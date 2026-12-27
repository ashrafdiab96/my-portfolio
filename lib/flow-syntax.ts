import type { Flow } from '@/content/types'

/**
 * Reads a ```flow block from an article:
 *
 *   How a tool call is handled.
 *   Client: AI assistant
 *   Check: !Permission check | !Input validation
 *
 * First line is the caption, then one stage per line. "!" marks a checkpoint.
 */
export function parseFlow(source: string): Flow {
  const [caption, ...lines] = source.trim().split('\n')
  const stages = lines.map((line) => {
    const separator = line.indexOf(':')
    if (separator < 1) throw new Error(`flow diagram: expected "Stage: item | item", got "${line}"`)
    return {
      title: line.slice(0, separator).trim(),
      nodes: line
        .slice(separator + 1)
        .split('|')
        .map((item) => item.trim())
        .map((item) =>
          item.startsWith('!') ? { label: item.slice(1).trim(), gate: true } : { label: item },
        ),
    }
  })
  if (!caption || stages.length < 2) {
    throw new Error('flow diagram: needs a caption and at least two stages')
  }
  return { caption, stages }
}
