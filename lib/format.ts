import type { YearMonth } from '@/content/types'

const month = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const day = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export const formatPeriod = (start: YearMonth, end?: YearMonth) =>
  `${month.format(new Date(start))} – ${end ? month.format(new Date(end)) : 'Present'}`

/** The calendar date somewhere at a moment in time, as 'YYYY-MM-DD'. */
export function dateInTimeZone(moment: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(moment)
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Takes an ISO date, 'YYYY-MM-DD'. */
export const formatDate = (date: string) => day.format(new Date(date))
