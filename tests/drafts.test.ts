import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { promisify } from 'node:util'
import { ARTICLES_DIR, parseArticle } from '../lib/articles.ts'
import { nextBin, startSite } from './support/server.ts'

/** Builds throwaway copies of the site that contain a draft and a scheduled
 *  article, so exclusion is tested on every run even when every real article is
 *  public. Both exist only in the copies. */
const SITE = [
  'app', 'components', 'content', 'lib', 'public',
  'next.config.mjs', 'package.json', 'postcss.config.mjs', 'tsconfig.json',
]
// Dated last, so they would be first on the homepage if they were let through.
const FIXTURES = [
  { slug: 'draft-exclusion-fixture', title: 'Draft exclusion fixture', status: 'draft', visibility: 'draft' },
  { slug: 'scheduled-exclusion-fixture', title: 'Scheduled exclusion fixture', status: 'published', visibility: 'scheduled' },
]
// Shares a category and tags with real articles, so it would also be "related".
const source = ({ title, status }: (typeof FIXTURES)[number]) => `---
title: ${title}
summary: Exists only while the tests run.
category: Architecture
tags: Testing, AI agents, Security
published: 2099-01-01
status: ${status}
---

## First section

## Second section
`
const publishedSlugs = readdirSync(ARTICLES_DIR)
  .filter((name) => name.endsWith('.md'))
  .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8')))
  .filter(({ visibility }) => visibility === 'public')
  .map(({ slug }) => slug)

const cleanups: (() => unknown)[] = []
after(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

/** The copy sits in .next: ignored by Git and lint, and close enough to the
 *  project to use its node_modules. */
async function serveWithFixtures(port: number, vercelEnv: 'production' | 'preview') {
  const cwd = mkdtempSync(join(process.cwd(), '.next', 'draft-fixture-'))
  cleanups.push(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))
  for (const name of SITE) cpSync(name, join(cwd, name), { recursive: true })
  for (const fixture of FIXTURES) {
    writeFileSync(join(cwd, 'content', 'articles', `${fixture.slug}.md`), source(fixture))
  }

  const env = { NODE_ENV: 'production', SHOW_DRAFTS: 'true', VERCEL_ENV: vercelEnv } as const
  await promisify(execFile)(process.execPath, [nextBin, 'build'], {
    cwd,
    env: { ...process.env, ...env },
  })
  const { origin, stop } = await startSite(port, { cwd, env })
  cleanups.push(stop)

  const read = async (path: string) => {
    const response = await fetch(origin + path)
    return { status: response.status, body: await response.text() }
  }
  const [home, writing, sitemap] = await Promise.all(['/', '/writing', '/sitemap.xml'].map(read))
  for (const { status } of [home, writing, sitemap]) assert.equal(status, 200)
  return { cwd, home, writing, sitemap, read }
}

const mentionsFixture = (body: string) =>
  FIXTURES.some(({ slug, title }) => body.includes(slug) || body.includes(title))

/** Build output that can be served: pages, their data and client scripts. Next's
 *  own trace files list every source file, and are never served. */
const generatedFiles = (cwd: string) =>
  ['server/app', 'static'].flatMap((folder) =>
    readdirSync(join(cwd, '.next', folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.endsWith('.nft.json'))
      .map((entry) => join(entry.parentPath, entry.name)),
  )

test('the fixtures are valid', () => {
  for (const fixture of FIXTURES) {
    assert.equal(parseArticle(`${fixture.slug}.md`, source(fixture)).visibility, fixture.visibility)
  }
})

test('production hides drafts and scheduled articles everywhere, even with SHOW_DRAFTS on', async () => {
  const { cwd, home, writing, sitemap, read } = await serveWithFixtures(4403, 'production')
  assert.ok(!mentionsFixture(home.body), 'homepage')
  assert.ok(!mentionsFixture(writing.body), 'Writing page')
  assert.ok(!mentionsFixture(sitemap.body), 'sitemap')
  for (const { slug, title } of FIXTURES) {
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 404)
    assert.match(article.body, /Page not found/)
    assert.ok(!article.body.includes(title), 'the 404 page must not reveal the article')
    assert.equal((await read(`/writing/${slug}/opengraph-image`)).status, 404)
  }
  for (const file of generatedFiles(cwd)) {
    assert.ok(!mentionsFixture(file) && !mentionsFixture(readFileSync(file, 'latin1')), file)
  }

  for (const slug of publishedSlugs) {
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 200, slug)
    assert.ok(!mentionsFixture(article.body), `${slug}: related articles or navigation`)
    assert.ok(writing.body.includes(`href="/writing/${slug}"`), slug)
    assert.ok(sitemap.body.includes(`/writing/${slug}<`), slug)
  }
})

// Also proves the checks above can fail: the same articles are found here.
test('a preview build with SHOW_DRAFTS shows both, labelled and marked noindex', async () => {
  const { cwd, home, writing, sitemap, read } = await serveWithFixtures(4404, 'preview')
  for (const { slug, visibility } of FIXTURES) {
    assert.ok(home.body.includes(`href="/writing/${slug}"`), `homepage: ${slug}`)
    assert.ok(writing.body.includes(`href="/writing/${slug}"`), `Writing page: ${slug}`)
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 200)
    assert.match(article.body, /<meta name="robots" content="noindex, nofollow"/)
    assert.match(article.body, new RegExp(`<strong[^>]*>${visibility}</strong>`))
  }
  assert.ok(generatedFiles(cwd).some((file) => mentionsFixture(readFileSync(file, 'latin1'))))
  const related = await Promise.all(publishedSlugs.map((slug) => read(`/writing/${slug}`)))
  assert.ok(related.some(({ body }) => mentionsFixture(body)), 'related articles')
  assert.ok(!mentionsFixture(sitemap.body), 'unpublished articles never enter the sitemap')
})
