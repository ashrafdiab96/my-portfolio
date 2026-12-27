import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { findMisplacedFiles } from '../lib/article-assets.ts'
import { parseMetadata } from '../lib/article-metadata.ts'

// Run by .githooks/pre-push. Reads committed content only, never the working tree, and
// every commit the destination does not have yet: a file deleted later stays readable in
// the history. Anything that cannot be checked is refused.

const ARTICLES = 'content/articles/'
const PRIVATE = /^refs\/(heads|tags)\/private\//

const git = (args: string[], input = '') =>
  execFileSync('git', args, {
    encoding: 'utf8',
    input,
    maxBuffer: 1 << 30,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
const lines = (text: string) => text.split('\n').filter(Boolean)
const lookUp = <K, V>(cache: Map<K, V>, key: K, find: () => V) => {
  if (!cache.has(key)) cache.set(key, find())
  return cache.get(key) as V
}

type Change = { commit: string; blob: string; path: string }

/** Every file added or changed by these commits, compared with each parent, so merges
 *  count too. A renamed file is listed under its new name. */
function changesIn(commits: string[]) {
  const options = ['-r', '-m', '--root', '--raw', '-z', '--no-abbrev', '--no-renames', '--diff-filter=d']
  const tokens = git(['diff-tree', '--stdin', ...options], commits.join('\n') + '\n').split('\0')
  const changes: Change[] = []
  let commit = ''
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i].trim()
    // ":100644 100644 <old blob> <new blob> M", then the path. Otherwise, a commit id.
    if (token.startsWith(':')) changes.push({ commit, blob: token.split(' ')[3], path: tokens[++i] })
    else if (token) commit = token.split(' ')[0]
  }
  return changes
}

/** The slug of the article a path belongs to, if it is an article or one of its files. */
const slugOf = (path: string) =>
  /^content\/articles\/([^/]+)(?:\.md|\/[^/]+)$/.exec(path)?.[1]

const now = new Date()
const states = new Map<string, string>()
const trees = new Map<string, Map<string, string>>()

/** Why an article is not public in a commit, or '' when it is. */
function hiddenReason(commit: string, slug: string) {
  const tree = lookUp(trees, commit, () => {
    const entries = git(['ls-tree', '-z', commit, ARTICLES]).split('\0').filter(Boolean)
    return new Map(entries.map((entry) => {
      const [info, path] = entry.split('\t')
      return [path, info.split(' ')[2]]
    }))
  })
  const blob = tree.get(`${ARTICLES}${slug}.md`)
  if (!blob) return `there is no article ${slug}.md beside it`
  return lookUp(states, `${blob} ${slug}`, () => {
    try {
      const { visibility, published } = parseMetadata(slug, git(['cat-file', 'blob', blob]), now, (message) => {
        throw new Error(message)
      })
      if (visibility === 'draft') return 'the article is a draft'
      return visibility === 'scheduled' ? `the article is not public until ${published}` : ''
    } catch (error) {
      return `its article cannot be checked: ${(error as Error).message}`
    }
  })
}

/** Commits the destination already has. Asked now, because the local copy of a remote can
 *  be out of date, or belong to another remote. */
function knownTo(url: string) {
  const ids = lines(git(['ls-remote', url])).map((line) => line.split('\t')[0])
  return lines(git(['cat-file', '--batch-check'], ids.join('\n') + '\n'))
    .filter((line) => / (commit|tag) /.test(line))
    .map((line) => `^${line.split(' ')[0]}`)
}

function check(url: string, updates: string[][]) {
  const problems = new Set<string>()
  const pushed = updates.filter(([, id]) => !/^0+$/.test(id))
  if (pushed.length === 0) return problems

  for (const [localRef, , remoteRef] of pushed) {
    const source = localRef === 'HEAD' ? git(['rev-parse', '--symbolic-full-name', 'HEAD']).trim() : localRef
    if (PRIVATE.test(source) || PRIVATE.test(remoteRef)) problems.add(`${source} is a private branch`)
  }

  const known = knownTo(url)
  const commits = lines(git(['rev-list', '--stdin'], [...pushed.map(([, id]) => id), ...known].join('\n') + '\n'))
  if (commits.length === 0) return problems
  const changes = changesIn(commits)

  // What the private branches of this clone hold, to recognise it under another name.
  const localFiles = lines(git(['rev-list', '--objects', '--branches', '--stdin'], known.join('\n') + '\n'))
    .map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)])
  const owners = new Map<string, Set<string>>()
  for (const [blob, path] of [...localFiles, ...changes.map(({ blob, path }) => [blob, path])]) {
    const slug = slugOf(path)
    if (slug) lookUp(owners, blob, () => new Set<string>()).add(slug)
  }
  const planned = [...readCalendar(commits[0]).matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/g)].map(([, slug]) => slug)
  const slugs = new Set([...planned, ...[...owners.values()].flatMap((set) => [...set])])

  for (const { commit, blob, path } of changes) {
    const refuse = (reason: string) => problems.add(`${path} in ${commit.slice(0, 7)}: ${reason}`)
    const slug = slugOf(path)
    if (slug) {
      const reason = hiddenReason(commit, slug)
      if (reason) refuse(reason)
    } else if (path.toLowerCase().startsWith(ARTICLES)) {
      refuse('only SLUG.md and SLUG/FILE belong in content/articles')
    } else if (findMisplacedFiles([path], [...slugs].filter((item) => hiddenReason(commit, item))).length > 0) {
      refuse('belongs to an unpublished article, or to content/articles/SLUG/')
    }
    const copyOf = [...(owners.get(blob) ?? [])].filter((item) => item !== slug)
    if (copyOf.length > 0 && copyOf.every((item) => hiddenReason(commit, item))) {
      refuse(`is a copy of a file of the unpublished article ${copyOf[0]}`)
    }
  }
  return problems
}

/** Its reserved names are known before the articles exist. */
function readCalendar(commit: string) {
  const [entry] = lines(git(['ls-tree', commit, 'docs/editorial-calendar.md']))
  return entry ? git(['cat-file', 'blob', entry.split(/\s/)[2]]) : ''
}

try {
  const updates = lines(readFileSync(0, 'utf8')).map((line) => line.split(' '))
  const problems = check(process.argv[3], updates)
  if (problems.size > 0) {
    console.error(`Push refused. This repository is public.\n${[...problems].map((item) => `  - ${item}`).join('\n')}
Deleting a file in a later commit does not help: it stays in the history. Start a new branch
from main with only what may be public. See "Releasing an article" in docs/editorial-standards.md.`)
    process.exitCode = 1
  }
} catch (error) {
  console.error(`Push refused, because it could not be checked: ${(error as Error).message}`)
  process.exitCode = 1
}
