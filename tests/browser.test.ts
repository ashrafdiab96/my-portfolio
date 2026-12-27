import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromePath, openPage } from './support/chrome.ts'
import { startSite } from './support/server.ts'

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
  ;({ origin, stop } = await startSite(4402))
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
