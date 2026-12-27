import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { promisify } from 'node:util'
import { ARTICLES_DIR, parseArticle } from '../lib/articles.ts'
import { nextBin, startSite } from './support/server.ts'

/** Builds throwaway copies of the site that contain a draft, so exclusion is
 *  tested on every run even when every real article is published. The draft
 *  exists only in the copies. */
const SITE = [
  'app', 'components', 'content', 'lib', 'public',
  'next.config.mjs', 'package.json', 'postcss.config.mjs', 'tsconfig.json',
]
const SLUG = 'draft-exclusion-fixture'
const TITLE = 'Draft exclusion fixture'
// Dated last, so it would be first on the homepage if it were let through.
const SOURCE = `---
title: ${TITLE}
summary: Exists only while the tests run.
category: Architecture
tags: Testing
published: 2099-01-01
status: draft
---

## First section

## Second section
`
const publishedSlugs = readdirSync(ARTICLES_DIR)
  .filter((name) => name.endsWith('.md'))
  .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8')))
  .filter(({ status }) => status === 'published')
  .map(({ slug }) => slug)

const cleanups: (() => unknown)[] = []
after(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

/** The copy sits in .next: ignored by Git and lint, and close enough to the
 *  project to use its node_modules. */
async function serveWithDraft(port: number, vercelEnv: 'production' | 'preview') {
  const cwd = mkdtempSync(join(process.cwd(), '.next', 'draft-fixture-'))
  cleanups.push(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))
  for (const name of SITE) cpSync(name, join(cwd, name), { recursive: true })
  writeFileSync(join(cwd, 'content', 'articles', `${SLUG}.md`), SOURCE)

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
  const [home, writing, sitemap, article] = await Promise.all(
    ['/', '/writing', '/sitemap.xml', `/writing/${SLUG}`].map(read),
  )
  for (const { status } of [home, writing, sitemap]) assert.equal(status, 200)
  return { home, writing, sitemap, article, read }
}

const mentionsDraft = (body: string) => body.includes(SLUG) || body.includes(TITLE)

test('the fixture is a valid draft', () => {
  assert.equal(parseArticle(`${SLUG}.md`, SOURCE).status, 'draft')
})

test('production hides a draft everywhere, even with SHOW_DRAFTS on', async () => {
  const { home, writing, sitemap, article, read } = await serveWithDraft(4403, 'production')
  assert.ok(!mentionsDraft(home.body), 'homepage')
  assert.ok(!mentionsDraft(writing.body), 'Writing page')
  assert.ok(!mentionsDraft(sitemap.body), 'sitemap')
  assert.equal(article.status, 404)
  assert.match(article.body, /Page not found/)
  assert.ok(!article.body.includes(TITLE), 'the 404 page must not reveal the draft')
  assert.equal((await read(`/writing/${SLUG}/opengraph-image`)).status, 404)

  for (const slug of publishedSlugs) {
    assert.equal((await read(`/writing/${slug}`)).status, 200, slug)
    assert.ok(writing.body.includes(`href="/writing/${slug}"`), slug)
    assert.ok(sitemap.body.includes(`/writing/${slug}<`), slug)
  }
})

// Also proves the checks above can fail: the same draft is found here.
test('a preview build with SHOW_DRAFTS shows the draft, marked noindex', async () => {
  const { home, writing, sitemap, article } = await serveWithDraft(4404, 'preview')
  assert.ok(home.body.includes(`href="/writing/${SLUG}"`), 'homepage')
  assert.ok(writing.body.includes(`href="/writing/${SLUG}"`), 'Writing page')
  assert.equal(article.status, 200)
  assert.match(article.body, /<meta name="robots" content="noindex, nofollow"/)
  assert.ok(!mentionsDraft(sitemap.body), 'drafts never enter the sitemap')
})
