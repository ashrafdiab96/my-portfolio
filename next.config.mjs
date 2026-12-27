import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'

/** @param {string} phase */
export default function config(phase) {
  if (phase !== PHASE_PRODUCTION_BUILD) return {}

  // One time for the whole build. Next renders pages in several processes, and a build
  // can run past midnight, so each must not read the clock for itself. The main process
  // sets this first and its workers inherit it. "env" also writes the value into the
  // compiled code, for anything the server renders after the build.
  process.env.PUBLICATION_TIME ||= new Date().toISOString()
  /** @type {import('next').NextConfig} */
  return { env: { PUBLICATION_TIME: process.env.PUBLICATION_TIME } }
}
