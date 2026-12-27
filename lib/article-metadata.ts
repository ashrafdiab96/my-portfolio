import { dateInTimeZone } from './format.ts'

// Read by the site and by the push guard (scripts/check-push.ts), so both always agree
// on what is public. Keep it free of React and of anything from node_modules.

export const categories = ['AI Engineering', 'Architecture', 'Engineering Practice'] as const
export type Category = (typeof categories)[number]

/** Only 'public' articles exist on the live site. 'scheduled' means approved for
 *  publication, with a date that has not arrived. */
export type Visibility = 'draft' | 'scheduled' | 'public'

/** Publication dates begin at midnight here. */
const EDITORIAL_TIME_ZONE = 'Africa/Cairo'

function parseDate(value: string, fail: (message: string) => never) {
  const date = new Date(value)
  // The round trip rejects impossible dates such as 2026-02-31.
  const valid = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  return valid ? value : fail(`"${value}" is not a valid YYYY-MM-DD date`)
}

/** Reads the block between the "---" lines, and returns it with the text below it.
 *  Visibility is decided here and nowhere else, as of `now`. */
export function parseMetadata(
  slug: string,
  source: string,
  now: Date,
  fail: (message: string) => never,
) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    fail('file name must be lowercase words joined by hyphens')
  }
  const parts = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'))
  if (!parts) return fail('missing metadata block between "---" lines')
  const [, header, body] = parts

  const fields = new Map<string, string>()
  for (const line of header.split('\n')) {
    const separator = line.indexOf(':')
    if (separator < 1) fail(`cannot read metadata line "${line}"`)
    const key = line.slice(0, separator).trim()
    if (fields.has(key)) fail(`"${key}" is given twice`)
    fields.set(key, line.slice(separator + 1).trim())
  }
  const required = (key: string) => fields.get(key) || fail(`"${key}" is required`)

  const category =
    categories.find((item) => item === required('category')) ??
    fail(`"category" must be one of: ${categories.join(', ')}`)
  const status = required('status')
  if (status !== 'draft' && status !== 'published') {
    return fail('"status" must be draft or published')
  }
  const published = parseDate(required('published'), fail)
  // Its place in the timeline, which is not a claim about when it went public.
  const editorial = parseDate(required('editorial'), fail)
  if (editorial > published) fail('"editorial" is later than "published"')
  const released = published <= dateInTimeZone(now, EDITORIAL_TIME_ZONE)
  const updatedField = fields.get('updated')
  const updated = updatedField ? parseDate(updatedField, fail) : undefined
  if (updated && updated < published) fail('"updated" is earlier than "published"')
  const visibility: Visibility = status === 'draft' ? 'draft' : released ? 'public' : 'scheduled'

  return {
    slug,
    title: required('title'),
    summary: required('summary'),
    category,
    tags: required('tags').split(',').map((tag) => tag.trim()).filter(Boolean),
    editorial,
    published,
    updated,
    visibility,
    body,
  }
}
