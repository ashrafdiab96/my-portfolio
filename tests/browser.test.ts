import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { categories, readArticles } from '../lib/articles.ts'
import { chromePath, openPage } from './support/chrome.ts'
import { buildTime, startSite } from './support/server.ts'

// Skipped on a machine without Chrome, but never silently in CI.
const options = { skip: !chromePath && !process.env.CI && 'Chrome is not installed' }

let origin = ''
let page: Awaited<ReturnType<typeof openPage>>
let stop = () => {}
after(async () => {
  await stop()
  await page?.close()
})
before(async () => {
  if (options.skip) return
  ;({ origin, stop } = await startSite())
  page = await openPage()
})

const menuIsOpen = () => page.evaluate<boolean>(`document.querySelector('header details').open`)
const openMenu = () => page.evaluate(`document.querySelector('header summary').click()`)

test('the mobile menu opens, closes with Escape and returns focus', options, async () => {
  await page.setWidth(390)
  await page.goto(origin)
  // The menu works before hydration; Escape needs the script.
  await page.evaluate(`new Promise((resolve) => setTimeout(resolve, 500))`)
  assert.equal(await menuIsOpen(), false)

  await openMenu()
  assert.equal(await menuIsOpen(), true)
  assert.deepEqual(
    await page.evaluate(
      `[...document.querySelectorAll('header details a')].map((a) => a.getAttribute('href'))`,
    ),
    ['/', '/work', '/about', '/writing', '/contact'],
  )

  await page.press('Escape')
  assert.equal(await menuIsOpen(), false)
  assert.equal(await page.evaluate(`document.activeElement.tagName`), 'SUMMARY')
})

test('choosing a page closes the mobile menu', options, async () => {
  await openMenu()
  await page.evaluate(`new Promise((resolve, reject) => {
    document.querySelector('header details a[href="/work"]').click()
    const timeout = setTimeout(() => reject(new Error('no navigation')), 5000)
    const poll = setInterval(() => {
      if (location.pathname !== '/work') return
      clearInterval(poll); clearTimeout(timeout); resolve()
    }, 50)
  })`)
  assert.equal(await menuIsOpen(), false)
})

test('every article is found by its title and by its category', options, async () => {
  const articles = readArticles(buildTime()).filter(({ visibility }) => visibility === 'public')
  await page.goto(`${origin}/writing`)
  await page.evaluate(`new Promise((resolve) => setTimeout(resolve, 500))`)
  /** Runs a step, waits for React, and returns the slugs that are listed. */
  const listedAfter = (step: string) =>
    page.evaluate<string[]>(`(async () => {
      ${step}
      await new Promise((resolve) => setTimeout(resolve, 50))
      return [...document.querySelectorAll('main li a[href^="/writing/"]')].map((a) => a.getAttribute('href').slice(9))
    })()`)
  const search = (text: string) => `
    const input = document.querySelector('input[type="search"]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(text)})
    input.dispatchEvent(new Event('input', { bubbles: true }))`
  const slugs = (list: typeof articles) => list.map(({ slug }) => slug)

  for (const { title, slug } of articles) {
    assert.deepEqual(await listedAfter(search(title)), [slug], title)
  }
  assert.deepEqual(await listedAfter(search('')), slugs(articles))
  for (const category of categories) {
    const choose = `[...document.querySelectorAll('main button')].find((b) => b.textContent === ${JSON.stringify(category)}).click()`
    assert.deepEqual(
      await listedAfter(choose),
      slugs(articles.filter((article) => article.category === category)),
      category,
    )
  }
})

test('no page scrolls sideways', options, async () => {
  const sitemap = await fetch(`${origin}/sitemap.xml`).then((response) => response.text())
  const paths = [...sitemap.matchAll(/<loc>([^<]*)/g)].map((match) => new URL(match[1]).pathname)
  for (const path of paths) {
    await page.goto(origin + path)
    for (const width of [320, 768, 1024]) {
      await page.setWidth(width)
      const content = await page.evaluate<number>('document.documentElement.scrollWidth')
      assert.ok(content <= width, `${path} is ${content}px wide at ${width}px`)
    }
  }
})
