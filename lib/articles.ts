import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cache } from 'react'

export const categories = ['AI Engineering', 'Architecture', 'Engineering Practice'] as const
export type Category = (typeof categories)[number]

export type Heading = { id: string; text: string; level: 2 | 3 }

/** Everything a listing needs. Safe to pass to client components. */
export type ArticleSummary = {
  slug: string
  title: string
  summary: string
  category: Category
  tags: string[]
  /** 'YYYY-MM-DD' */
  published: string
  updated?: string
  status: 'draft' | 'published'
  readingMinutes: number
}

export type Article = ArticleSummary & { body: string; headings: Heading[] }

const ARTICLES_DIR = join(process.cwd(), 'content', 'articles')
const WORDS_PER_MINUTE = 220
const FENCE = /^(```|~~~)/

/** Drafts appear in local development, or in a build that opts in with
 *  SHOW_DRAFTS=true. A Vercel production deployment never shows them. */
export const draftsVisible =
  process.env.NODE_ENV === 'development' ||
  (process.env.SHOW_DRAFTS === 'true' && process.env.VERCEL_ENV !== 'production')

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')

function parseDate(value: string, fail: (message: string) => never) {
  const date = new Date(value)
  // The round trip rejects impossible dates such as 2026-02-31.
  const valid = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  return valid ? value : fail(`"${value}" is not a valid YYYY-MM-DD date`)
}

function parseHeadings(body: string, fail: (message: string) => never) {
  const headings: Heading[] = []
  let inFence = false
  for (const line of body.split('\n')) {
    if (FENCE.test(line)) inFence = !inFence
    if (inFence) continue
    if (/^# /.test(line)) fail('use "##" for sections: the title is already the page heading')
    const match = /^(#{2,3}) (.+)$/.exec(line)
    if (!match) continue
    const text = match[2].replace(/[`*]/g, '').trim()
    const id = slugify(text)
    if (!id || headings.some((heading) => heading.id === id)) {
      fail(`heading "${text}" needs a unique name to be linkable`)
    }
    headings.push({ id, text, level: match[1].length === 2 ? 2 : 3 })
  }
  return headings
}

/** Turns one Markdown file into an article. Throws on any invalid metadata, so
 *  a mistake fails the build instead of reaching the site. */
export function parseArticle(fileName: string, source: string): Article {
  const fail = (message: string): never => {
    throw new Error(`content/articles/${fileName}: ${message}`)
  }

  const slug = fileName.replace(/\.md$/, '')
  if (slug !== slugify(slug)) fail('file name must be lowercase words joined by hyphens')

  const parts = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'))
  if (!parts) return fail('missing metadata block between "---" lines')
  const [, header, body] = parts

  const fields = new Map<string, string>()
  for (const line of header.split('\n')) {
    const separator = line.indexOf(':')
    if (separator < 1) fail(`cannot read metadata line "${line}"`)
    fields.set(line.slice(0, separator).trim(), line.slice(separator + 1).trim())
  }
  const required = (key: string) => fields.get(key) || fail(`"${key}" is required`)

  const category =
    categories.find((item) => item === required('category')) ??
    fail(`"category" must be one of: ${categories.join(', ')}`)
  const status = required('status')
  if (status !== 'draft' && status !== 'published') {
    return fail('"status" must be draft or published')
  }
  const published = parseDate(required('published'), fail)
  const updatedField = fields.get('updated')
  const updated = updatedField ? parseDate(updatedField, fail) : undefined
  if (updated && updated < published) fail('"updated" is earlier than "published"')

  return {
    slug,
    title: required('title'),
    summary: required('summary'),
    category,
    tags: required('tags').split(',').map((tag) => tag.trim()).filter(Boolean),
    published,
    updated,
    status,
    readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
    body,
    headings: parseHeadings(body, fail),
  }
}

/** All visible articles, newest first. Every file is validated, drafts too. */
export const getArticles = cache((): Article[] =>
  readdirSync(ARTICLES_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8')))
    .filter(({ status }) => status === 'published' || draftsVisible)
    .sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug)),
)

export const getArticleSummaries = (): ArticleSummary[] =>
  getArticles().map((article) => ({
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    category: article.category,
    tags: article.tags,
    published: article.published,
    updated: article.updated,
    status: article.status,
    readingMinutes: article.readingMinutes,
  }))

/** Articles that share a category or tags, closest match first. */
export function getRelated(article: ArticleSummary, limit = 2) {
  return getArticles()
    .filter(({ slug }) => slug !== article.slug)
    .map((other) => ({
      other,
      score:
        other.tags.filter((tag) => article.tags.includes(tag)).length +
        (other.category === article.category ? 1 : 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ other }) => other)
}
