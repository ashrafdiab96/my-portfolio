import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** Serves the existing production build. Call `stop` in a top-level after(). */
export async function startSite(port: number) {
  if (!existsSync('.next/BUILD_ID')) throw new Error('Run "pnpm build" before "pnpm test"')

  const next = join('node_modules', 'next', 'dist', 'bin', 'next')
  const server = spawn(process.execPath, [next, 'start', '-p', String(port)], { stdio: 'ignore' })
  const stop = () => void server.kill()

  const origin = `http://localhost:${port}`
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Port ${port} is not available`)
    const ready = await fetch(origin).then(
      ({ ok }) => ok,
      () => false,
    )
    if (ready) return { origin, stop }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  stop()
  throw new Error('The site did not start')
}
