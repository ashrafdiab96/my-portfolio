import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { profile } from '../content/profile.ts'
import { ARTICLES_DIR, parseArticle } from '../lib/articles.ts'
import { startSite } from './support/server.ts'

const articles = readdirSync(ARTICLES_DIR)
  .filter((name) => name.endsWith('.md'))
  .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8')))
const published = articles.filter(({ status }) => status === 'published')
const drafts = articles.filter(({ status }) => status === 'draft')

const caseStudies = ['/work/hive', '/work/ads-manager', '/work/minvo', '/work/storytime']
const pages = [
  '/', '/work', '/about', '/writing', '/contact',
  ...caseStudies,
  ...published.map(({ slug }) => `/writing/${slug}`),
]

const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map((match) => match[1])
const decode = (text: string) =>
  text.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', "'")
const meta = (html: string, name: string) => {
  const value = new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1]
  return value && decode(value)
}
/** What a reader sees: no scripts, and no comment markers inside text. */
const visibleText = (html: string) =>
  decode(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')

let origin = ''
let stop = () => {}
after(() => stop())
const html = new Map<string, string>()

before(async () => {
  ;({ origin, stop } = await startSite(4401))
  await Promise.all(
    pages.map(async (path) => {
      const response = await fetch(origin + path)
      assert.equal(response.status, 200, path)
      html.set(path, await response.text())
    }),
  )
})
const page = (path: string) => html.get(path) ?? assert.fail(`${path} was not loaded`)

describe('every page', () => {
  test('has one h1, its own title and description, and a canonical address', () => {
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const path of pages) {
      const source = page(path)
      assert.equal(all(source, /<(h1)[ >]/g).length, 1, `${path}: h1`)
      assert.equal(all(source, /<(main)[ >]/g).length, 1, `${path}: main`)
      titles.add(all(source, /<title>([^<]*)/g)[0])
      descriptions.add(meta(source, 'description') ?? '')
      const canonical = new URL(path, profile.siteUrl).href.replace(/\/$/, '')
      const [actual] = all(source, /<link rel="canonical" href="([^"]*)"/g)
      assert.equal(actual?.replace(/\/$/, ''), canonical, path)
      assert.equal(meta(source, 'og:url')?.replace(/\/$/, ''), canonical, path)
      assert.equal(meta(source, 'twitter:card'), 'summary_large_image', path)
      assert.equal(meta(source, 'robots'), undefined, `${path} must be indexable`)
    }
    assert.equal(titles.size, pages.length)
    assert.equal(descriptions.size, pages.length)
  })

  test('has no duplicate ids, and heading levels are not skipped', () => {
    for (const path of pages) {
      const ids = all(page(path), /<[a-z][^>]* id="([^"]+)"/g)
      assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], path)
      const levels = all(page(path), /<h([1-6])[ >]/g).map(Number)
      for (const [i, level] of levels.entries()) {
        assert.ok(level <= (levels[i - 1] ?? 0) + 1, `${path}: h${levels[i - 1]} then h${level}`)
      }
    }
  })

  test('has a working preview image', async () => {
    const images = new Set(pages.map((path) => meta(page(path), 'og:image') ?? ''))
    await Promise.all(
      [...images].map(async (image) => {
        const url = new URL(image)
        assert.equal(url.origin, profile.siteUrl)
        const response = await fetch(origin + url.pathname)
        assert.equal(response.status, 200, image)
        assert.equal(response.headers.get('content-type'), 'image/png', image)
      }),
    )
  })

  test('links only to pages and sections that exist', async () => {
    const targets = new Map<string, string>()
    for (const path of pages) {
      for (const href of all(page(path), /<a [^>]*href="([^"]+)"/g)) {
        const url = new URL(decode(href), origin + path)
        if (url.origin !== origin) continue
        if (url.hash) {
          assert.ok(page(url.pathname).includes(`id="${url.hash.slice(1)}"`), `${path} → ${href}`)
        }
        targets.set(url.pathname, path)
      }
    }
    await Promise.all(
      [...targets].map(async ([target, from]) => {
        const { status } = await fetch(origin + target)
        assert.equal(status, 200, `${from} → ${target}`)
      }),
    )
  })

  test('opens external links safely', () => {
    for (const path of pages) {
      for (const tag of page(path).match(/<a [^>]*target="_blank"[^>]*>/g) ?? []) {
        assert.match(tag, /rel="noopener noreferrer"/, `${path}: ${tag}`)
        assert.match(tag, /href="https:\/\//, `${path}: ${tag}`)
      }
    }
  })
})

test('the headline is the same everywhere it appears', () => {
  assert.equal(profile.title, 'Senior Full Stack Engineer & Applied AI Engineer')
  assert.ok(all(page('/'), /<title>([^<]*)/g).some((title) => decode(title).includes(profile.title)))
  const [h1] = all(page('/'), /<h1[^>]*>([\s\S]*?)<\/h1>/g)
  assert.equal(visibleText(h1).trim(), `Ashraf Diab ${profile.title}`)
  const person = JSON.parse(all(page('/'), /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])
  assert.equal(person['@graph'][0].jobTitle, profile.title)
  for (const path of pages) assert.ok(visibleText(page(path)).includes(profile.title), path)
})

test('home and About pair each role with its own dates', () => {
  for (const path of ['/', '/about']) {
    const text = visibleText(page(path))
    for (const role of [
      'Senior Full Stack Engineer & Applied AI Engineer September 2026 – Present',
      'Full Stack Developer January 2026 – August 2026',
      'Senior Full Stack Developer January 2025 – December 2025',
      'Full Stack Developer August 2023 – December 2024',
    ]) {
      assert.ok(text.includes(role), `${path}: ${role}`)
    }
  }
})

test('unknown addresses return 404', async () => {
  for (const path of ['/nope', '/work/nope', '/writing/nope', '/work/hive/nope']) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 404, path)
    const body = await response.text()
    assert.match(body, /Page not found/)
    assert.equal(meta(body, 'robots'), 'noindex', path)
  }
})

test('drafts are not reachable, listed or in the sitemap', async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`).then((response) => response.text())
  for (const { slug, title } of drafts) {
    assert.equal((await fetch(`${origin}/writing/${slug}`)).status, 404, slug)
    assert.ok(!sitemap.includes(slug), slug)
    for (const path of ['/', '/writing']) assert.ok(!decode(page(path)).includes(title), slug)
  }
})

test('published articles are listed and described', () => {
  for (const article of published) {
    for (const path of ['/', '/writing']) {
      assert.ok(page(path).includes(`href="/writing/${article.slug}"`), `${path}: ${article.slug}`)
    }
    const source = page(`/writing/${article.slug}`)
    assert.equal(meta(source, 'og:type'), 'article')
    assert.equal(meta(source, 'article:published_time'), article.published)
    const posting = JSON.parse(all(source, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])
    assert.equal(posting['@type'], 'BlogPosting')
    assert.equal(posting.headline, article.title)
    assert.equal(posting.author.name, profile.name)
    for (const { id } of article.headings) {
      assert.match(source, new RegExp(`<h[23] id="${id}"`), `${article.slug}#${id}`)
    }
  }
})

test('the sitemap lists exactly the public pages', async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`).then((response) => response.text())
  const expected = pages.map((path) => new URL(path, profile.siteUrl).href)
  assert.deepEqual(all(sitemap, /<loc>([^<]*)/g).sort(), expected.sort())
  const robots = await fetch(`${origin}/robots.txt`).then((response) => response.text())
  assert.ok(robots.includes(`Sitemap: ${profile.siteUrl}/sitemap.xml`))
})

test('the CV downloads as a PDF from its public address', async () => {
  assert.equal(profile.cv.href, '/ashraf-diab-cv.pdf')
  const response = await fetch(origin + profile.cv.href)
  assert.equal(response.headers.get('content-type'), 'application/pdf')
  const file = Buffer.from(await response.arrayBuffer())
  assert.equal(file.subarray(0, 5).toString(), '%PDF-')
  for (const path of ['/', '/about', '/contact']) {
    assert.match(page(path), /<a href="\/ashraf-diab-cv\.pdf" download="[^"]+\.pdf"/, path)
  }
})
