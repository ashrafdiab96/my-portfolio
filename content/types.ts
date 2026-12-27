/** 'YYYY-MM' */
export type YearMonth = `${number}-${number}`

export type FlowNode = {
  label: string
  /** Marks a checkpoint: a human approval or an automated safeguard. */
  gate?: boolean
}

export type FlowStage = { title: string; nodes: FlowNode[] }

/** A left-to-right workflow. Always conceptual: never real infrastructure. */
export type Flow = { caption: string; stages: FlowStage[] }

export type TitledText = { title: string; body: string }

export type Decision = { title: string; choice: string; tradeOff: string }

export type CaseStudy = {
  slug: string
  name: string
  kind: string
  /** One sentence for listings, search results and social previews. */
  summary: string
  role: string
  period: string
  /** Public product page, when there is one. */
  link?: { label: string; href: string }
  /** What was team work, what was mine, and what is not claimed. */
  scope: string
  overview: string[]
  problem: string[]
  responsibilities: string[]
  challenges: TitledText[]
  flow: Flow
  approach: string[]
  decisions: Decision[]
  safeguards: TitledText[]
  results: string[]
  stack: string[]
}

export type Project = {
  name: string
  kind: 'E-commerce' | 'Marketplace' | 'Business systems' | 'Corporate and non-profit'
  description: string
  tags: string[]
  /** Omitted for internal systems and for sites that are no longer online. */
  href?: string
}
