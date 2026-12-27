import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { experience, tenure } from '../content/experience.ts'
import { profile } from '../content/profile.ts'
import { learning, skillGroups } from '../content/skills.ts'
import { ARTICLES_DIR, parseArticle, showsUnpublished } from '../lib/articles.ts'

/** Approved by the owner. A change here must also reach the CV. */
const APPROVED_ROLES = {
  Minvo: [
    ['Senior Full Stack Engineer & Applied AI Engineer', '2026-09', undefined],
    ['Full Stack Developer', '2026-01', '2026-08'],
  ],
  'Link TSP': [
    ['Senior Full Stack Developer', '2025-01', '2025-12'],
    ['Full Stack Developer', '2023-08', '2024-12'],
  ],
  'Mishkatnour Foundation': [['Full Stack Developer', '2021-08', '2023-07']],
  'F&D Engineering': [['Full Stack Developer', '2020-08', '2021-07']],
}

describe('career', () => {
  test('roles and dates match the approved history', () => {
    const actual = Object.fromEntries(
      experience.map(({ company, roles }) => [
        company,
        roles.map(({ title, start, end }) => [title, start, end]),
      ]),
    )
    assert.deepEqual(actual, APPROVED_ROLES)
  })

  test('the current role carries the headline title', () => {
    assert.equal(experience[0].roles[0].title, profile.title)
    assert.equal(experience[0].roles[0].end, undefined)
  })

  test('roles run newest first, without overlaps', () => {
    const roles = experience.flatMap((employer) => employer.roles)
    for (const [i, { start, end }] of roles.entries()) {
      if (end) assert.ok(start <= end, `${start} is after ${end}`)
      const newer = roles[i - 1]
      if (newer) assert.ok(end && end < newer.start, `${end} overlaps ${newer.start}`)
    }
  })

  test('tenure covers every role at an employer', () => {
    assert.deepEqual(tenure(experience[1]), { start: '2023-08', end: '2025-12' })
  })
})

test('skills being learned are not also claimed as production skills', () => {
  const production = skillGroups.flatMap(({ items }) => items).join('\n').toLowerCase()
  for (const item of learning.items) {
    assert.ok(!production.includes(item.toLowerCase()), `${item} is in both lists`)
  }
  for (const name of ['langchain', 'langgraph', 'langfuse', 'pgvector', 'fastapi', 'react agents']) {
    assert.ok(!production.includes(name), `${name} is not production experience`)
  }
})

describe('articles', () => {
  const repository = readdirSync(ARTICLES_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => parseArticle(name, readFileSync(join(ARTICLES_DIR, name), 'utf8')))
  const article = (body: string, fields: Record<string, string> = {}, now?: Date) =>
    parseArticle(
      'example.md',
      `---\n${Object.entries({
        title: 'Example',
        summary: 'A summary',
        category: 'Architecture',
        tags: 'One, Two',
        published: '2026-12-01',
        status: 'draft',
        ...fields,
      })
        .filter(([, value]) => value)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n')}\n---\n${body}`,
      now,
    )

  test('every article in the repository is valid', () => {
    for (const { slug, headings } of repository) {
      assert.ok(headings.length > 1, `${slug} has no sections`)
    }
  })

  test('an article links only to articles published before it', () => {
    const dates = new Map(repository.map(({ slug, published }) => [slug, published]))
    for (const { slug, published, body } of repository) {
      for (const [, target] of body.matchAll(/\]\(\/writing\/([^)#]+)/g)) {
        const date = dates.get(target)
        assert.ok(date && date <= published, `${slug} links to ${target}, which may not be public yet`)
      }
    }
  })

  test('an article becomes public at midnight in Cairo, in winter and summer time', () => {
    const cases = [
      ['2027-02-07', '2027-02-06T21:59:59Z', 'scheduled'],
      ['2027-02-07', '2027-02-06T22:00:00Z', 'public'],
      ['2027-05-02', '2027-05-01T20:59:59Z', 'scheduled'],
      ['2027-05-02', '2027-05-01T21:00:00Z', 'public'],
      ['2027-01-01', '2026-12-31T22:00:00Z', 'public'],
    ]
    for (const [published, now, expected] of cases) {
      const { visibility } = article('', { published, status: 'published' }, new Date(now))
      assert.equal(visibility, expected, `${published} at ${now}`)
    }
  })

  test('a draft stays a draft after its date', () => {
    const { visibility } = article('', { published: '2026-12-01' }, new Date('2027-06-01'))
    assert.equal(visibility, 'draft')
  })

  test('contents links survive formatting, links and punctuation', () => {
    const { headings } = article(
      '## `useId` & [C++](https://example.com), isn’t it?\n\n````md\n```\n## Not a heading\n```\n````\n\n### snake_case **bold** ##\n',
    )
    assert.deepEqual(headings, [
      { id: 'useid-c-isnt-it', text: 'useId & C++, isn’t it?', level: 2 },
      { id: 'snake-case-bold', text: 'snake_case bold', level: 3 },
    ])
  })

  test('mistakes are rejected', () => {
    const cases: [RegExp, () => unknown][] = [
      [/needs a unique name/, () => article('## Same\n\n## **Same**')],
      [/needs a unique name/, () => article('## ???')],
      [/use "##"/, () => article('# Title')],
      [/"title" is required/, () => article('', { title: '' })],
      [/"category" must be one of/, () => article('', { category: 'Other' })],
      [/"status" must be/, () => article('', { status: 'ready' })],
      [/not a valid/, () => article('', { published: '2026-02-31' })],
      [/earlier than/, () => article('', { updated: '2026-11-01' })],
    ]
    for (const [message, run] of cases) assert.throws(run, message)
  })

  test('unpublished articles never show in a production deployment', () => {
    assert.equal(showsUnpublished({ NODE_ENV: 'development' }), true)
    assert.equal(showsUnpublished({ NODE_ENV: 'production' }), false)
    assert.equal(showsUnpublished({ NODE_ENV: 'production', SHOW_DRAFTS: 'true' }), true)
    assert.equal(
      showsUnpublished({ NODE_ENV: 'production', SHOW_DRAFTS: 'true', VERCEL_ENV: 'production' }),
      false,
    )
  })
})
