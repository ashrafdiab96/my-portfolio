import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

export const nextBin = join(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next')

type SiteOptions = { cwd?: string; env?: NodeJS.ProcessEnv }

/** Serves an existing production build. Call `stop` in a top-level after(). */
export async function startSite(port: number, { cwd = process.cwd(), env }: SiteOptions = {}) {
  if (!existsSync(join(cwd, '.next', 'BUILD_ID'))) throw new Error('Run "pnpm build" before "pnpm test"')

  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], {
    cwd,
    env: { ...process.env, ...env },
    stdio: 'ignore',
  })
  /** Resolves once the process is gone, so its files can be deleted. */
  const stop = async () => {
    if (server.exitCode !== null || server.signalCode !== null) return
    const exited = new Promise((resolve) => server.once('exit', resolve))
    server.kill()
    await exited
  }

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
  await stop()
  throw new Error('The site did not start')
}
