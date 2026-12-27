import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, test } from 'node:test'

/** Runs real "git push" commands through the real hook, between throwaway repositories
 *  on this machine. All articles and files are invented. */
const root = mkdtempSync(join(tmpdir(), 'push-guard-'))
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))

/** Midnight in Cairo, when 7 February 2027 begins. */
const MIDNIGHT = Date.parse('2027-02-06T22:00:00Z')
const fixedClock = (time: number) => {
  const code = `const Real=Date;globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[${time}]))}static now(){return ${time}}}`
  return `--import data:text/javascript,${encodeURIComponent(code)}`
}

const inherited = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
const environment = {
  ...Object.fromEntries(inherited),
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: join(root, 'no-config'),
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
} as unknown as NodeJS.ProcessEnv

const run = (cwd: string, args: string[], time = MIDNIGHT, commitDate = '') =>
  new Promise<{ code: number; output: string }>((resolve) => {
    const env = { ...environment, NODE_OPTIONS: fixedClock(time), GIT_COMMITTER_DATE: commitDate }
    execFile('git', args, { cwd, env }, (error, stdout, stderr) =>
      resolve({ code: error ? 1 : 0, output: stdout + stderr }),
    )
  })

const article = (published: string, status: string, extra = '') => `---
title: Invented article
summary: Exists only in this test.
category: Architecture
tags: Testing
editorial: 2026-06-14
published: ${published}
status: ${status}
${extra}---

Text.
`
const DRAFT = article('2027-02-07', 'draft')
const FUTURE = article('2027-02-08', 'published')
const RELEASED = article('2027-02-07', 'published')

async function repository(name: string) {
  const cwd = join(root, name)
  let commits = 0
  const git = async (...args: string[]) => {
    const { code, output } = await run(cwd, args)
    assert.equal(code, 0, `git ${args.join(' ')}\n${output}`)
    return output.trim()
  }
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
    writeFileSync(join(cwd, path), content)
  }
  return {
    cwd,
    git,
    write,
    remove: (path: string) => rmSync(join(cwd, path)),
    move(from: string, to: string) {
      mkdirSync(dirname(join(cwd, to)), { recursive: true })
      renameSync(join(cwd, from), join(cwd, to))
    },
    /** Commits everything, after writing these files. Each commit is a minute later, because
     *  Git lists newer commits first. */
    async commit(files: Record<string, string> = {}) {
      for (const [path, content] of Object.entries(files)) write(path, content)
      await git('add', '--all')
      const date = new Date(MIDNIGHT + ++commits * 60_000).toISOString()
      const { code, output } = await run(cwd, ['commit', '--quiet', '--message', 'Change'], MIDNIGHT, date)
      assert.equal(code, 0, output)
    },
    push: (args: string[], time?: number) => run(cwd, ['push', ...args], time),
  }
}
type Repository = Awaited<ReturnType<typeof repository>>

/** A public repository with a released article, and a clone with the hook turned on. */
const template = (async () => {
  mkdirSync(join(root, 'template'))
  const repo = await repository('template')
  await run(root, ['init', '--quiet', '--bare', '--initial-branch=main', 'template-public'])
  await repo.git('init', '--quiet', '--initial-branch=main')
  await repo.commit({
    'public/images/shared.png': 'shared',
    'content/articles/old-article.md': article('2026-12-27', 'published'),
    'content/articles/old-article/old-1x1.png': 'old',
    'docs/editorial-calendar.md': '| `planned-article` | 2027-03-07 |\n',
  })
  await repo.git('push', '--quiet', '../template-public', 'main')
})()

type Scenario = {
  name: string
  /** Prepares commits. Returns the arguments of "git push", "origin work" unless given. */
  prepare: (repo: Repository) => Promise<string[] | void>
  /** Undefined when the push must be allowed. */
  refused?: RegExp
  time?: number
}

const A = 'content/articles/new-article'
const scenarios: Scenario[] = [
  { name: 'a published article with its files', prepare: (r) => r.commit({ [`${A}.md`]: RELEASED, [`${A}/a-1x1.png`]: 'a' }) },
  { name: 'a release taken from a private branch', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'private/one')
    await r.commit({ [`${A}.md`]: DRAFT, [`${A}/a-1x1.png`]: 'a', 'content/articles/other-draft.md': DRAFT })
    await r.git('switch', '--quiet', 'work')
    await r.git('checkout', 'private/one', '--', `${A}.md`, A)
    await r.commit({ [`${A}.md`]: RELEASED })
  } },
  { name: 'a shared image, and a change to a released article', prepare: (r) => r.commit({ 'public/images/other.png': 'o', 'content/articles/old-article/old-1x1.png': 'new' }) },
  { name: 'a deleted branch', async prepare(r) {
    await r.git('push', '--quiet', 'origin', 'work:gone')
    return ['origin', ':gone']
  } },
  { name: 'a draft', prepare: (r) => r.commit({ [`${A}.md`]: DRAFT }), refused: /new-article\.md.*draft/ },
  { name: 'a future article', prepare: (r) => r.commit({ [`${A}.md`]: FUTURE }), refused: /not public until 2027-02-08/ },
  { name: 'an article one second before its date', prepare: (r) => r.commit({ [`${A}.md`]: RELEASED }), time: MIDNIGHT - 1000, refused: /not public until 2027-02-07/ },
  { name: 'an article one second before a date in summer time', prepare: (r) => r.commit({ [`${A}.md`]: article('2027-05-02', 'published') }), time: Date.parse('2027-05-01T20:59:59Z'), refused: /not public until 2027-05-02/ },
  { name: 'an article at the start of a date in summer time', prepare: (r) => r.commit({ [`${A}.md`]: article('2027-05-02', 'published') }), time: Date.parse('2027-05-01T21:00:00Z') },
  { name: 'a file of a draft', prepare: (r) => r.commit({ [`${A}.md`]: DRAFT, [`${A}/a.pdf`]: 'a' }), refused: /new-article\/a\.pdf.*draft/ },
  { name: 'a file of a future article', prepare: (r) => r.commit({ [`${A}.md`]: FUTURE, [`${A}/a-1x1.png`]: 'a' }), refused: /a-1x1\.png.*not public until/ },
  { name: 'a file without an article', prepare: (r) => r.commit({ [`${A}/a-1x1.png`]: 'a' }), refused: /no article new-article\.md/ },
  { name: 'a file named after a planned article', prepare: (r) => r.commit({ 'public/images/planned-article-1x1.png': 'a' }), refused: /belongs to an unpublished article/ },
  { name: 'a file in a public folder for articles', prepare: (r) => r.commit({ 'public/writing/a.png': 'a' }), refused: /belongs to/ },
  { name: 'a file that is neither an article nor one of its files', prepare: (r) => r.commit({ 'content/articles/Notes.MD': 'a' }), refused: /only SLUG\.md/ },
  { name: 'a draft deleted again', async prepare(r) {
    await r.commit({ [`${A}.md`]: DRAFT })
    r.remove(`${A}.md`)
    await r.commit()
  }, refused: /new-article\.md.*draft/ },
  { name: 'a file deleted again', async prepare(r) {
    await r.commit({ [`${A}/a-1x1.png`]: 'a' })
    r.remove(`${A}/a-1x1.png`)
    await r.commit()
  }, refused: /a-1x1\.png/ },
  { name: 'a file moved and renamed within the pushed commits', async prepare(r) {
    await r.commit({ [`${A}/a-1x1.png`]: 'a' })
    r.move(`${A}/a-1x1.png`, 'public/images/harmless.png')
    await r.commit()
  }, refused: /harmless\.png.*copy of a file of the unpublished article new-article/ },
  { name: 'a renamed copy of a file from a private branch', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'private/one')
    await r.commit({ [`${A}.md`]: DRAFT, [`${A}/a-1x1.png`]: 'a' })
    await r.git('switch', '--quiet', 'work')
    await r.commit({ 'public/images/harmless.png': 'a' })
  }, refused: /harmless\.png.*copy of/ },
  { name: 'a private branch without articles', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'private/one')
    await r.commit({ 'notes.txt': 'n' })
    return ['origin', 'private/one']
  }, refused: /private branch/ },
  { name: 'a private branch under another name', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'private/one')
    await r.commit({ 'notes.txt': 'n' })
    return ['origin', 'HEAD:refs/heads/harmless']
  }, refused: /private branch/ },
  { name: 'several branches, one with a draft', async prepare(r) {
    await r.commit({ 'notes.txt': 'n' })
    await r.git('switch', '--quiet', '--create', 'second')
    await r.commit({ [`${A}.md`]: DRAFT })
    return ['origin', 'work', 'second']
  }, refused: /draft/ },
  { name: 'a tag on a draft', async prepare(r) {
    await r.commit({ [`${A}.md`]: DRAFT })
    await r.git('tag', '--annotate', '--message', 'Tag', 'v1')
    return ['origin', 'v1']
  }, refused: /draft/ },
  { name: 'a merge that brings in a draft', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'side')
    await r.commit({ [`${A}.md`]: DRAFT })
    await r.git('switch', '--quiet', 'work')
    await r.commit({ 'notes.txt': 'n' })
    await r.git('merge', '--quiet', '--no-edit', 'side')
  }, refused: /draft/ },
  { name: 'a file added only while merging', async prepare(r) {
    await r.git('switch', '--quiet', '--create', 'side')
    await r.commit({ 'side.txt': 's' })
    await r.git('switch', '--quiet', 'work')
    await r.commit({ 'notes.txt': 'n' })
    await r.git('merge', '--quiet', '--no-commit', 'side')
    await r.commit({ [`${A}/a-1x1.png`]: 'a' })
  }, refused: /no article/ },
  { name: 'commits that only another remote has', async prepare(r) {
    await r.git('init', '--quiet', '--bare', '../another-remote')
    await r.git('remote', 'add', 'backup', '../another-remote')
    await r.commit({ [`${A}.md`]: DRAFT })
    await r.git('push', '--quiet', '--no-verify', 'backup', 'work')
  }, refused: /draft/ },
  { name: 'an impossible date', prepare: (r) => r.commit({ [`${A}.md`]: article('2027-02-31', 'published') }), refused: /cannot be checked.*2027-02-31/ },
  { name: 'an unknown status', prepare: (r) => r.commit({ [`${A}.md`]: article('2027-02-07', 'ready') }), refused: /cannot be checked.*status/ },
  { name: 'metadata given twice', prepare: (r) => r.commit({ [`${A}.md`]: article('2027-02-07', 'draft', 'status: published\n') }), refused: /given twice/ },
  { name: 'missing metadata', prepare: (r) => r.commit({ [`${A}.md`]: 'Text only.\n' }), refused: /missing metadata/ },
]

describe('the push guard', { concurrency: 6 }, () => {
  for (const [i, { name, prepare, refused, time }] of scenarios.entries()) {
    test(`${refused ? 'refuses' : 'allows'} ${name}`, async () => {
      await template
      mkdirSync(join(root, String(i)))
      cpSync(join(root, 'template'), join(root, String(i), 'work'), { recursive: true })
      cpSync(join(root, 'template-public'), join(root, String(i), 'public'), { recursive: true })
      const repo = await repository(join(String(i), 'work'))
      await repo.git('remote', 'add', 'origin', '../public')
      await repo.git('config', 'core.hooksPath', join(process.cwd(), '.githooks'))
      await repo.git('switch', '--quiet', '--create', 'work')

      const args = (await prepare(repo)) ?? ['origin', 'work']
      const before = await repo.git('ls-remote', 'origin')
      // A change that is not committed has no effect on the answer.
      if (refused) repo.write(`${A}.md`, RELEASED)
      const { code, output } = await repo.push(args, time)
      const changed = before !== (await repo.git('ls-remote', 'origin'))
      if (refused) assert.match(output, refused)
      assert.deepEqual({ code, changed }, refused ? { code: 1, changed: false } : { code: 0, changed: true }, output)
    })
  }
})
