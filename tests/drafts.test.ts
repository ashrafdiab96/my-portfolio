import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { parseArticle, readArticles } from '../lib/articles.ts'
import { buildTime, nextBin, startSite } from './support/server.ts'

/** Builds throwaway copies of the site with extra articles around a publication
 *  boundary, so exclusion is tested on every run even when every real article is
 *  public. The extra articles exist only in the copies. */
const SITE = [
  'app', 'components', 'content', 'lib', 'public',
  'next.config.mjs', 'package.json', 'postcss.config.mjs', 'tsconfig.json',
]
/** Midnight in Cairo, when 31 December 2098 begins. */
const MIDNIGHT = '2098-12-30T22:00:00Z'
// Dated last, so they would be first on the homepage if they were let through.
const DRAFT = { slug: 'draft-exclusion-fixture', title: 'Draft exclusion fixture', published: '2098-12-31', status: 'draft' }
const RELEASED = { slug: 'released-today-fixture', title: 'Released today fixture', published: '2098-12-31', status: 'published' }
const SCHEDULED = { slug: 'scheduled-exclusion-fixture', title: 'Scheduled exclusion fixture', published: '2099-01-01', status: 'published' }
const FIXTURES = [DRAFT, RELEASED, SCHEDULED]
type Fixture = (typeof FIXTURES)[number]

// Shares a category and tags with real articles, so it would also be "related".
const source = ({ slug, title, published, status }: Fixture) => `---
title: ${title}
summary: Exists only while the tests run.
category: Architecture
tags: Testing, AI agents, Security
editorial: ${published}
published: ${published}
status: ${status}
---

## First section

![Diagram](/writing/${slug}/diagram-1x1.png "Caption")

## Second section

[Notes](/writing/${slug}/notes.pdf)
`

/** A real image, with the slug behind it so that a copy can be found in any file. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const assets = ({ slug }: Fixture) => [
  { path: `/writing/${slug}/diagram-1x1.png`, type: 'image/png', content: Buffer.concat([Buffer.from(PNG, 'base64'), Buffer.from(slug)]) },
  { path: `/writing/${slug}/notes.pdf`, type: 'application/pdf', content: Buffer.from(`%PDF ${slug}`) },
]
const optimized = (path: string) => `/_next/image?url=${encodeURIComponent(path)}&w=640&q=75`

const publishedSlugs = readArticles(new Date(MIDNIGHT))
  .filter(({ visibility }) => visibility === 'public')
  .map(({ slug }) => slug)

const cleanups: (() => unknown)[] = []
after(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

/** The copy sits in .next: ignored by Git and lint, and close enough to the
 *  project to use its node_modules. */
async function serveWithFixtures(variables: Record<string, string>) {
  const cwd = mkdtempSync(join(process.cwd(), '.next', 'draft-fixture-'))
  cleanups.push(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))
  for (const name of SITE) cpSync(name, join(cwd, name), { recursive: true })
  for (const fixture of FIXTURES) {
    writeFileSync(join(cwd, 'content', 'articles', `${fixture.slug}.md`), source(fixture))
    mkdirSync(join(cwd, 'content', 'articles', fixture.slug))
    for (const { path, content } of assets(fixture)) {
      writeFileSync(join(cwd, 'content', 'articles', path.replace('/writing/', '')), content)
    }
  }

  const env = { ...process.env, NODE_ENV: 'production', SHOW_DRAFTS: 'true', ...variables } as const
  await promisify(execFile)(process.execPath, [nextBin, 'build'], {
    cwd,
    env,
  })
  const { origin, stop } = await startSite({ cwd, env })
  cleanups.push(stop)

  const read = async (path: string) => {
    const response = await fetch(origin + path)
    return { status: response.status, body: await response.text() }
  }
  const [home, writing, sitemap] = await Promise.all(['/', '/writing', '/sitemap.xml'].map(read))
  for (const { status } of [home, writing, sitemap]) assert.equal(status, 200)
  return { cwd, origin, home, writing, sitemap, read }
}

const mentions = (body: string, fixtures: Fixture[]) =>
  fixtures.some(({ slug, title }) => body.includes(slug) || body.includes(title))

/** Build output that can be served: pages, their data and client scripts. Next's
 *  own trace files list every source file, and are never served. */
const generatedFiles = (cwd: string) =>
  ['server/app', 'static'].flatMap((folder) =>
    readdirSync(join(cwd, '.next', folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.endsWith('.nft.json'))
      .map((entry) => join(entry.parentPath, entry.name)),
  )

type Site = Awaited<ReturnType<typeof serveWithFixtures>>

async function assertAssetsServed({ origin, read }: Site, fixture: Fixture) {
  const page = await read(`/writing/${fixture.slug}`)
  for (const { path, type, content } of assets(fixture)) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('content-type'), type)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), content)
    assert.ok(page.body.includes(path) || page.body.includes(encodeURIComponent(path)), path)
  }
  assert.equal((await fetch(origin + optimized(assets(fixture)[0].path))).status, 200, 'the image as pages load it')
}

async function assertHidden({ cwd, origin, home, writing, sitemap, read }: Site, hidden: Fixture[]) {
  for (const { path } of hidden.flatMap(assets)) {
    assert.equal((await read(path)).status, 404, path)
    assert.ok(!(await fetch(origin + optimized(path))).ok, `${path} through the image optimizer`)
  }
  assert.ok(!mentions(home.body, hidden), 'homepage')
  assert.ok(!mentions(writing.body, hidden), 'Writing page')
  assert.ok(!mentions(sitemap.body, hidden), 'sitemap')
  for (const { slug, title } of hidden) {
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 404)
    assert.match(article.body, /Page not found/)
    assert.ok(!article.body.includes(title), 'the 404 page must not reveal the article')
    assert.equal((await read(`/writing/${slug}/opengraph-image`)).status, 404)
  }
  for (const file of generatedFiles(cwd)) {
    assert.ok(!mentions(file, hidden) && !mentions(readFileSync(file, 'latin1'), hidden), file)
  }
  for (const slug of publishedSlugs) {
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 200, slug)
    assert.ok(!mentions(article.body, hidden), `${slug}: related articles or navigation`)
    assert.ok(writing.body.includes(`href="/writing/${slug}"`), slug)
    assert.ok(sitemap.body.includes(`/writing/${slug}<`), slug)
  }
}

test('the fixtures stand on both sides of midnight', () => {
  const visibility = (fixture: Fixture) =>
    parseArticle(`${fixture.slug}.md`, source(fixture), new Date(MIDNIGHT)).visibility
  assert.deepEqual(FIXTURES.map(visibility), ['draft', 'public', 'scheduled'])
})

test('a production build shows exactly what its publication time allows', async () => {
  const site = await serveWithFixtures({ VERCEL_ENV: 'production', PUBLICATION_TIME: MIDNIGHT })
  await assertHidden(site, [DRAFT, SCHEDULED])

  const link = `href="/writing/${RELEASED.slug}"`
  assert.ok(site.home.body.includes(link), 'homepage')
  assert.ok(site.writing.body.includes(link), 'Writing page')
  assert.ok(site.sitemap.body.includes(`/writing/${RELEASED.slug}<`), 'sitemap')
  const article = await site.read(`/writing/${RELEASED.slug}`)
  assert.equal(article.status, 200)
  assert.ok(!article.body.includes('noindex'), 'a released article is indexable')
  assert.match(article.body, /"datePublished":"2098-12-31"/)
  assert.equal((await site.read(`/writing/${RELEASED.slug}/opengraph-image`)).status, 200)
  await assertAssetsServed(site, RELEASED)
  const related = await Promise.all(publishedSlugs.map((slug) => site.read(`/writing/${slug}`)))
  assert.ok(related.some(({ body }) => mentions(body, [RELEASED])), 'related articles')
})

test('a build that runs past midnight keeps the time it started with', async () => {
  const clock = pathToFileURL(join(process.cwd(), 'tests', 'support', 'clock.mjs')).href
  const site = await serveWithFixtures({
    VERCEL_ENV: 'production',
    PUBLICATION_TIME: '',
    NODE_OPTIONS: `--import ${clock}`,
    CLOCK_BOUNDARY: MIDNIGHT,
    CLOCK_PARENT: String(process.pid),
  })
  const started = buildTime(site.cwd).getTime()
  assert.ok(started < Date.parse(MIDNIGHT) && started > Date.parse(MIDNIGHT) - 3_600_001)
  await assertHidden(site, FIXTURES)
})

// Also proves the checks above can fail: the same articles are found here.
test('a preview build with SHOW_DRAFTS shows all, labelled and marked noindex', async () => {
  const site = await serveWithFixtures({
    VERCEL_ENV: 'preview',
    PUBLICATION_TIME: '2098-12-30T21:59:59Z',
  })
  const { cwd, home, writing, sitemap, read } = site
  for (const fixture of FIXTURES) await assertAssetsServed(site, fixture)
  for (const { slug, status } of FIXTURES) {
    assert.ok(home.body.includes(`href="/writing/${slug}"`), `homepage: ${slug}`)
    assert.ok(writing.body.includes(`href="/writing/${slug}"`), `Writing page: ${slug}`)
    const article = await read(`/writing/${slug}`)
    assert.equal(article.status, 200)
    assert.match(article.body, /<meta name="robots" content="noindex, nofollow"/)
    const label = status === 'draft' ? 'draft' : 'scheduled'
    assert.match(article.body, new RegExp(`<strong[^>]*>${label}</strong>`))
  }
  assert.ok(generatedFiles(cwd).some((file) => mentions(readFileSync(file, 'latin1'), FIXTURES)))
  const related = await Promise.all(publishedSlugs.map((slug) => read(`/writing/${slug}`)))
  assert.ok(related.some(({ body }) => mentions(body, FIXTURES)), 'related articles')
  assert.ok(!mentions(sitemap.body, FIXTURES), 'unpublished articles never enter the sitemap')
})
