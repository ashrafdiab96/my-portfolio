import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { inflateSync } from 'node:zlib'
import { profile } from '../content/profile.ts'
import { readArticles } from '../lib/articles.ts'
import { formatDate } from '../lib/format.ts'
import { buildTime, startSite } from './support/server.ts'

const articles = readArticles(buildTime())
const published = articles.filter(({ visibility }) => visibility === 'public')
const unpublished = articles.filter(({ visibility }) => visibility !== 'public')
/** The homepage shows only the latest few. */
const onHomepage = published.slice(0, 3)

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
/** The PDF with its compressed streams opened. Images and fonts stay as they are. */
const pdfText = (file: Buffer) => {
  const raw = file.toString('latin1')
  const opened = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map(([, data]) => {
    try {
      return inflateSync(Buffer.from(data, 'latin1')).toString('latin1')
    } catch {
      return ''
    }
  })
  return [raw, ...opened].join('\n')
}

const siteHost = new URL(profile.siteUrl).hostname
let origin = ''
let stop = () => {}
after(() => stop())
const html = new Map<string, string>()

before(async () => {
  ;({ origin, stop } = await startSite())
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
        // Full addresses of this site count as internal links too.
        if (url.origin !== origin && url.hostname.replace(/^www\./, '') !== siteHost) continue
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

test('every address the site publishes about itself is on the official domain', () => {
  // The other tests compare with profile.siteUrl, so the value itself is pinned here.
  assert.equal(profile.siteUrl, 'https://ashrafdiab.com')
  for (const path of pages) assert.ok(!page(path).includes('vercel.app'), path)

  const person = JSON.parse(all(page('/'), /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])
  assert.equal(person['@graph'][0].url, `${profile.siteUrl}/`)
  for (const { slug } of published) {
    const source = page(`/writing/${slug}`)
    const url = `${profile.siteUrl}/writing/${slug}`
    const posting = JSON.parse(all(source, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])
    assert.equal(posting.url, url)
    assert.equal(posting.mainEntityOfPage, url)
    assert.equal(posting.image, `${url}/opengraph-image`)
    const shares = all(source, /href="(https:\/\/(?:www\.linkedin\.com\/sharing|twitter\.com\/intent)[^"]*)"/g)
    assert.equal(shares.length, 2, slug)
    for (const share of shares) assert.equal(new URL(decode(share)).searchParams.get('url'), url)
  }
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

test('drafts and scheduled articles are not reachable, listed or in the sitemap', async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`).then((response) => response.text())
  for (const { slug, title } of unpublished) {
    assert.equal((await fetch(`${origin}/writing/${slug}`)).status, 404, slug)
    assert.ok(!sitemap.includes(slug), slug)
    for (const path of pages) {
      assert.ok(!page(path).includes(slug) && !decode(page(path)).includes(title), `${path}: ${slug}`)
    }
  }
})

test('published articles are listed and described', () => {
  for (const article of published) {
    const link = `href="/writing/${article.slug}"`
    assert.ok(page('/writing').includes(link), article.slug)
    assert.equal(page('/').includes(link), onHomepage.includes(article), `homepage: ${article.slug}`)
    const source = page(`/writing/${article.slug}`)
    assert.equal(meta(source, 'og:type'), 'article')
    assert.equal(meta(source, 'article:published_time'), article.published)
    const posting = JSON.parse(all(source, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])
    assert.equal(posting['@type'], 'BlogPosting')
    // Search engines get the real date. The editorial date is only shown, under its own name.
    assert.equal(posting.datePublished, article.published)
    assert.equal(posting.dateModified, article.updated ?? article.published)
    const dates = `Editorial date ${formatDate(article.editorial)} Published ${formatDate(article.published)}`
    assert.ok(visibleText(source).includes(dates), article.slug)
    assert.equal(posting.headline, article.title)
    assert.equal(posting.author.name, profile.name)
    for (const { id } of article.headings) {
      assert.match(source, new RegExp(`<h[23] id="${id}"`), `${article.slug}#${id}`)
    }
  }
})

test('the Writing page lists every article once, newest editorial date first', () => {
  const [main] = all(page('/writing'), /<main[^>]*>([\s\S]*?)<\/main>/g)
  const newestFirst = published.toSorted((a, b) => b.editorial.localeCompare(a.editorial))
  assert.deepEqual(all(main, /href="\/writing\/([^"]+)"/g), newestFirst.map(({ slug }) => slug))
  assert.deepEqual(
    all(visibleText(main), /Editorial date (\w+ \d+, \d{4})/g),
    newestFirst.map(({ editorial }) => formatDate(editorial)),
  )
  assert.ok(visibleText(main).includes(` ${published.length} articles `))
})

test('the sitemap gives the day an article really changed', async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`).then((response) => response.text())
  for (const article of published) {
    const address = `<loc>${profile.siteUrl}/writing/${article.slug}</loc>`
    const entry = `${address}\n<lastmod>${article.updated ?? article.published}</lastmod>`
    assert.ok(sitemap.includes(entry), article.slug)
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
  const links = all(pdfText(file), /\/URI ?\(([^)]*)\)/g)
  assert.ok(links.includes(`${profile.siteUrl}/`), `CV links: ${links.join(', ')}`)
  assert.ok(!links.some((link) => link.includes('vercel.app')))
  for (const path of ['/', '/about', '/contact']) {
    assert.match(page(path), /<a href="\/ashraf-diab-cv\.pdf" download="[^"]+\.pdf"/, path)
  }
})
