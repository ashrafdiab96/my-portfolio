import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { experience, tenure } from '../content/experience.ts'
import { profile } from '../content/profile.ts'
import { learning, skillGroups } from '../content/skills.ts'
import { findAssetProblems, findMisplacedFiles } from '../lib/article-assets.ts'
import { findBrokenLinks } from '../lib/article-links.ts'
import { parseArticle, publicationTime, readArticles, showsUnpublished } from '../lib/articles.ts'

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
  const repository = readArticles(new Date())
  const article = (
    body: string,
    { slug = 'example', ...fields }: Record<string, string> = {},
    now = new Date('2026-12-15'),
  ) =>
    parseArticle(
      `${slug}.md`,
      `---\n${Object.entries({
        title: 'Example',
        summary: 'A summary',
        category: 'Architecture',
        tags: 'One, Two',
        editorial: '2026-11-01',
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

  describe('links', () => {
    const NOW = new Date('2027-03-01')
    const targets = [
      article('## Setup', { slug: 'older', published: '2027-01-01', status: 'published' }, NOW),
      article('## Setup', { slug: 'newer', published: '2027-02-20', status: 'published' }, NOW),
      article('## Setup', { slug: 'future', published: '2027-04-01', status: 'published' }, NOW),
      article('## Setup', { slug: 'hidden', published: '2027-01-01', status: 'draft' }, NOW),
    ]
    const broken = (body: string, fields: Record<string, string> = {}) => {
      const source = article(
        `## Intro\n\n${body}`,
        { published: '2027-02-01', status: 'published', ...fields },
        NOW,
      )
      return findBrokenLinks([source, ...targets])
    }

    test('that readers can follow are accepted', () => {
      for (const body of [
        '[a](/writing/older)',
        '[a](/writing/older/)',
        '[a](/writing/older#setup)',
        '[a](/writing/older?ref=x#setup)',
        '[a](https://ashrafdiab.com/writing/older#setup)',
        '[a](https://www.ashrafdiab.com/writing/older)',
        '[a][ref]\n\n[ref]: /writing/older#setup',
        '[a](#intro)',
        '[a](/writing)',
        '[a](/work/minvo)',
        '[a](mailto:someone@example.com)',
        '[a](https://example.com/writing/missing#nowhere)',
        'https://example.com/writing/missing',
        '`[a](/writing/missing)`',
        '```md\n[a](/writing/missing)\n```',
      ]) {
        assert.deepEqual(broken(body), [], body)
      }
    })

    test('to a missing, hidden or later article, or a missing section, are rejected', () => {
      const cases: [string, RegExp][] = [
        ['[a](/writing/missing)', /does not exist/],
        ['[a](https://ashrafdiab.com/writing/missing)', /does not exist/],
        ['[a](http://www.ashrafdiab.com/writing/missing?x=1)', /does not exist/],
        ['https://ashrafdiab.com/writing/missing', /does not exist/],
        ['[a][ref]\n\n[ref]: /writing/missing "Title"', /does not exist/],
        ['[a](</writing/missing>)', /does not exist/],
        ['[![x](/writing/example/i-1x1.png)](/writing/missing)', /does not exist/],
        ['| a |\n| - |\n| [a](/writing/missing) |', /does not exist/],
        ['[a](/writing/hidden)', /a draft/],
        ['[a](/writing/newer)', /not public until 2027-02-20/],
        ['[a](/writing/future)', /not public until 2027-04-01/],
        ['[a](/writing/older#nope)', /section that does not exist/],
        ['[a](#nope)', /section that does not exist/],
        ['[a](older)', /must start with/],
        ['[a](../work)', /must start with/],
        ['[a](javascript:alert(1))', /must start with/],
        ['[a]()', /must start with/],
      ]
      for (const [body, reason] of cases) {
        const problems = broken(body)
        assert.equal(problems.length, 1, body)
        assert.match(problems[0], reason, body)
        assert.match(problems[0], /^content\/articles\/example\.md: /)
      }
    })

    test('added in an update may point to what was public by then', () => {
      assert.deepEqual(broken('[a](/writing/newer)', { updated: '2027-02-25' }), [])
      // The date of the update does not help while the target is still hidden.
      assert.match(broken('[a](/writing/future)', { updated: '2027-04-02' })[0], /not public until/)
    })

    test('between drafts follow the same dates', () => {
      assert.deepEqual(broken('[a](/writing/hidden)', { status: 'draft' }), [])
      assert.match(broken('[a](/writing/future)', { status: 'draft' })[0], /not public until/)
    })
  })

  test('the build fixes one publication time, and only an exact one', () => {
    assert.equal(publicationTime('2027-02-06T22:00:00Z').getTime(), Date.UTC(2027, 1, 6, 22))
    assert.equal(publicationTime('2027-02-07T00:00:00+02:00').getTime(), Date.UTC(2027, 1, 6, 22))
    for (const value of ['tomorrow', '2027-02-07', '2027-02-07T00:00:00', '2027-02-31T00:00:0Z']) {
      assert.throws(() => publicationTime(value), /PUBLICATION_TIME/, value)
    }
    const before = Date.now()
    assert.ok(publicationTime('').getTime() >= before, 'development follows the clock')
  })

  test('the calendar plans three articles together, then one every two weeks, and matches the files', () => {
    const FIRST_RELEASE = Date.UTC(2026, 11, 27)
    const TWO_WEEKS = 14 * 24 * 60 * 60_000
    const calendar = readFileSync('docs/editorial-calendar.md', 'utf8')
    const rows = [...calendar.matchAll(/^\| (\d\d) \| (.+?) \| `(.+?)` \| (\d{4}-\d\d-\d\d) \| (\d) \|$/gm)]
    const planned = rows.map(([, id, title, slug, date, phase]) => ({ id, title, slug, date, phase }))
    assert.equal(planned.length, 12)
    assert.equal(new Set(planned.map(({ slug }) => slug)).size, 12)
    for (const [i, { id, date, phase }] of planned.entries()) {
      assert.equal(Number(id), i + 1)
      assert.equal(Number(phase), Math.floor(i / 3) + 1)
      // 01 to 03 share the first date. Each later article follows the one before it.
      assert.equal(Date.parse(date), FIRST_RELEASE + TWO_WEEKS * Math.max(0, i - 2), id)
    }
    for (const { slug, title, published } of repository) {
      const plan = planned.find((item) => item.slug === slug)
      // A late article carries the date it really went public, from the status table.
      const released = new RegExp(`^\\| ${plan?.id} \\|.* (\\d{4}-\\d\\d-\\d\\d) \\|$`, 'm').exec(calendar)?.[1]
      if (plan) assert.deepEqual({ title, published }, { title: plan.title, published: released ?? plan.date })
      else assert.ok(calendar.includes(`| \`${slug}\` | ${published} |`), `${slug} is not in the calendar`)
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

  test('images must be files of their own article', () => {
    const own = article('![a](/writing/example/a-1x1.png)\n\n[b](/writing/example/b.pdf) [cv](/ashraf-diab-cv.pdf)\n')
    assert.deepEqual(own.assets, ['a-1x1.png', 'b.pdf'])
    for (const address of ['/images/a-1x1.png', '/writing/other/a-1x1.png', 'https://example.com/a-1x1.png']) {
      assert.throws(() => article(`![a](${address})\n`), /must be \/writing\/example\/NAME/, address)
    }
  })

  test('files must match what the articles use', () => {
    const problems = findAssetProblems(
      [{ slug: 'one', assets: ['a-1x1.png', 'missing-1x1.png', 'page.html'] }],
      new Map([['one', ['a-1x1.png', 'page.html', 'unused.pdf']], ['no-article', ['a-1x1.png']]]),
    )
    assert.deepEqual(problems.map((problem) => problem.replace('content/articles/', '')), [
      'one/missing-1x1.png: used by the article, but missing',
      'one/page.html: must be one of: avif, gif, jpg, pdf, png, svg, webp',
      'one/unused.pdf: not used by the article',
      'no-article/: there is no article no-article.md',
    ])
  })

  test('files of hidden articles are found outside their folder', () => {
    const misplaced = [
      'public/images/hidden-one-1x1.png', 'public\\hidden-one\\a.png', 'public/Hidden-One.pdf',
      'public/writing/a.png', 'public/articles/a.png',
    ]
    const fine = ['public/icon.svg', 'public/images/hidden-ones.png', 'public/images/a.png', 'app/writing/page.tsx']
    assert.deepEqual(findMisplacedFiles([...misplaced, ...fine], ['hidden-one']), misplaced)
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
      [/"editorial" is required/, () => article('', { editorial: '' })],
      [/not a valid/, () => article('', { editorial: '2026-02-31' })],
      [/"editorial" is later than/, () => article('', { editorial: '2026-12-02' })],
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
