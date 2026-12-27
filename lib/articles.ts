import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cache } from 'react'
import { dateInTimeZone } from './format.ts'
import { findBrokenLinks } from './article-links.ts'
import { type Heading, parseBody, slugify } from './headings.ts'

export const categories = ['AI Engineering', 'Architecture', 'Engineering Practice'] as const
export type Category = (typeof categories)[number]

/** Only 'public' articles exist on the live site. 'scheduled' means approved for
 *  publication, with a date that has not arrived. */
export type Visibility = 'draft' | 'scheduled' | 'public'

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
  visibility: Visibility
  readingMinutes: number
}

export type Article = ArticleSummary & {
  body: string
  headings: Heading[]
  /** Every link address in the body, as written. */
  links: string[]
}

export const ARTICLES_DIR = join(process.cwd(), 'content', 'articles')
const WORDS_PER_MINUTE = 220
/** Publication dates begin at midnight here. */
const EDITORIAL_TIME_ZONE = 'Africa/Cairo'

/** Drafts and scheduled articles appear in local development, or in a build that
 *  opts in with SHOW_DRAFTS=true. A Vercel production deployment never shows them. */
export const showsUnpublished = (env: Record<string, string | undefined>) =>
  env.NODE_ENV === 'development' ||
  (env.SHOW_DRAFTS === 'true' && env.VERCEL_ENV !== 'production')

const unpublishedVisible = showsUnpublished(process.env)

/** The moment that decides what is public. A production build fixes one for all its
 *  pages (see next.config.mjs). Development has none, and follows the clock. */
export function publicationTime(value = process.env.PUBLICATION_TIME) {
  if (!value) return new Date()
  // Without a zone, the same value would mean another moment on another machine.
  const time = /T.+(Z|[+-]\d\d:\d\d)$/.test(value) ? new Date(value) : undefined
  if (!time || Number.isNaN(time.getTime())) {
    throw new Error(`PUBLICATION_TIME "${value}" must look like 2027-02-06T22:00:00Z`)
  }
  return time
}

function parseDate(value: string, fail: (message: string) => never) {
  const date = new Date(value)
  // The round trip rejects impossible dates such as 2026-02-31.
  const valid = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  return valid ? value : fail(`"${value}" is not a valid YYYY-MM-DD date`)
}

/** Turns one Markdown file into an article. Throws on any invalid metadata, so
 *  a mistake fails the build instead of reaching the site.
 *
 *  Visibility is decided here and nowhere else, as of `now`. */
export function parseArticle(fileName: string, source: string, now: Date): Article {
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
  const released = published <= dateInTimeZone(now, EDITORIAL_TIME_ZONE)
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
    visibility: status === 'draft' ? 'draft' : released ? 'public' : 'scheduled',
    readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
    body,
    ...parseBody(body, fail),
  }
}

/** Every article, newest first, hidden ones too. Throws if any is invalid or links
 *  somewhere its readers could not go. */
export function readArticles(now: Date): Article[] {
  const articles = readdirSync(ARTICLES_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8'), now))
    .sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug))
  const broken = findBrokenLinks(articles)
  if (broken.length > 0) throw new Error(broken.join('\n'))
  return articles
}

/** The articles this build may show, newest first. Pages use this, never the files. */
export const getArticles = cache((): Article[] =>
  readArticles(publicationTime()).filter(
    ({ visibility }) => visibility === 'public' || unpublishedVisible,
  ),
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
    visibility: article.visibility,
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
