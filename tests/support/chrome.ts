import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Chrome is already on developer machines and GitHub runners, so the few
 *  checks that need a browser talk to it directly instead of adding one. */
export const chromePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((path) => path && existsSync(path))

type Reply = { id?: number; method?: string; result?: unknown; error?: { message: string } }

/** Call `close` in a top-level after(). */
export async function openPage() {
  if (!chromePath) throw new Error('Chrome was not found. Set CHROME_PATH')
  const profileDir = mkdtempSync(join(tmpdir(), 'portfolio-test-'))
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    ...(process.env.CI ? ['--no-sandbox'] : []),
    'about:blank',
  ])
  const close = async () => {
    // Already gone if it crashed: there is no exit left to wait for.
    const running = chrome.exitCode === null && chrome.signalCode === null
    const closed = running && new Promise((resolve) => chrome.once('exit', resolve))
    chrome.kill()
    await closed
    rmSync(profileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  }

  const port = await new Promise<string>((resolve, reject) => {
    let output = ''
    chrome.once('exit', () => reject(new Error(`Chrome did not start: ${output}`)))
    chrome.stderr.on('data', (chunk) => {
      output += chunk
      const match = /ws:\/\/[^:]+:(\d+)\//.exec(output)
      if (match) resolve(match[1])
    })
  })
  const targets: { type: string; webSocketDebuggerUrl: string }[] = await fetch(
    `http://127.0.0.1:${port}/json`,
  ).then((response) => response.json())
  const target = targets.find(({ type }) => type === 'page')
  if (!target) throw new Error('Chrome opened without a page')

  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }))

  let nextId = 0
  const waiting = new Map<number, (reply: Reply) => void>()
  let onLoad = () => {}
  socket.addEventListener('message', ({ data }) => {
    const reply: Reply = JSON.parse(String(data))
    if (reply.id) waiting.get(reply.id)?.(reply)
    if (reply.method === 'Page.loadEventFired') onLoad()
  })
  const send = (method: string, params: object = {}) =>
    new Promise<unknown>((resolve, reject) => {
      const id = ++nextId
      waiting.set(id, ({ result, error }) => {
        waiting.delete(id)
        if (error) reject(new Error(error.message))
        else resolve(result)
      })
      socket.send(JSON.stringify({ id, method, params }))
    })
  await send('Page.enable')

  return {
    async close() {
      socket.close()
      await close()
    },
    setWidth: (width: number) =>
      send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: true }),
    async goto(url: string) {
      const loaded = new Promise<void>((resolve) => (onLoad = resolve))
      await send('Page.navigate', { url })
      await loaded
    },
    async evaluate<T>(expression: string): Promise<T> {
      const reply = (await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })) as { result: { value: T }; exceptionDetails?: { text: string } }
      if (reply.exceptionDetails) throw new Error(`${reply.exceptionDetails.text}: ${expression}`)
      return reply.result.value
    },
    async press(key: string) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key })
    },
  }
}
