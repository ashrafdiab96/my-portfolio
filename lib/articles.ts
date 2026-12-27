import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { cache } from 'react'
import { findAssetProblems, findMisplacedFiles, ownAsset } from './article-assets.ts'
import { findBrokenLinks } from './article-links.ts'
import { type Category, parseMetadata, type Visibility } from './article-metadata.ts'
import { type Heading, parseBody } from './headings.ts'

export { categories, type Category, type Visibility } from './article-metadata.ts'

/** Everything a listing needs. Safe to pass to client components. */
export type ArticleSummary = {
  slug: string
  title: string
  summary: string
  category: Category
  tags: string[]
  /** Its place in the timeline, 'YYYY-MM-DD'. Listings are ordered by it. */
  editorial: string
  /** The day it really went public, 'YYYY-MM-DD'. Metadata for search engines uses it. */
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
  /** Names of its images and attachments, kept in content/articles/<slug>/. */
  assets: string[]
}

export const ARTICLES_DIR = join(process.cwd(), 'content', 'articles')
const PUBLIC_DIR = join(process.cwd(), 'public')
const WORDS_PER_MINUTE = 220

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

/** Turns one Markdown file into an article. Throws on any invalid metadata, so
 *  a mistake fails the build instead of reaching the site. */
export function parseArticle(fileName: string, source: string, now: Date): Article {
  const fail = (message: string): never => {
    throw new Error(`content/articles/${fileName}: ${message}`)
  }
  const { body, ...metadata } = parseMetadata(fileName.replace(/\.md$/, ''), source, now, fail)
  const { slug } = metadata
  const { headings, links, images } = parseBody(body, fail)
  for (const image of images) {
    if (!ownAsset(slug, image)) {
      fail(`image "${image}" must be /writing/${slug}/NAME, with the file in content/articles/${slug}/`)
    }
  }
  const assets = [...images, ...links].flatMap((address) => ownAsset(slug, address) ?? [])

  return {
    ...metadata,
    readingMinutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
    body,
    headings,
    links,
    assets: [...new Set(assets)],
  }
}

/** Files below a folder, as paths from the project root. */
const filesBelow = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(process.cwd(), join(entry.parentPath, entry.name)))

/** Every article, newest first, hidden ones too. Throws if any is invalid, links
 *  somewhere its readers could not go, or has files that could be seen too early. */
export function readArticles(now: Date): Article[] {
  const articles = readdirSync(ARTICLES_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8'), now))
    .sort((a, b) => b.editorial.localeCompare(a.editorial) || a.slug.localeCompare(b.slug))

  const folders = readdirSync(ARTICLES_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  const hidden = articles.filter(({ visibility }) => visibility !== 'public')
  const problems = [
    ...findBrokenLinks(articles),
    ...findAssetProblems(
      articles,
      new Map(folders.map(({ name }) => [name, readdirSync(join(ARTICLES_DIR, name))])),
    ),
    ...findMisplacedFiles(filesBelow(PUBLIC_DIR), hidden.map(({ slug }) => slug)).map(
      (path) => `${path}: move it to content/articles/SLUG/. Everything in public/ is served at once`,
    ),
  ]
  if (problems.length > 0) throw new Error(problems.join('\n'))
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
    editorial: article.editorial,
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
