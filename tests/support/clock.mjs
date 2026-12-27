// Preloaded into a build by tests/drafts.test.ts. The first process of the build runs an
// hour before CLOCK_BOUNDARY and every other process or thread an hour after it, as when
// a build runs past midnight.
import { isMainThread } from 'node:worker_threads'

const HOUR = 3_600_000
const RealDate = Date
const isFirst = isMainThread && process.ppid === Number(process.env.CLOCK_PARENT)
const start = Date.parse(process.env.CLOCK_BOUNDARY) + (isFirst ? -HOUR : HOUR)
const shift = start - RealDate.now()

globalThis.Date = class Date extends RealDate {
  constructor(...args) {
    if (args.length > 0) super(...args)
    else super(RealDate.now() + shift)
  }
  static now() {
    return RealDate.now() + shift
  }
}
