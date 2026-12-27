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

/** Takes an ISO date, 'YYYY-MM-DD'. */
export const formatDate = (date: string) => day.format(new Date(date))
