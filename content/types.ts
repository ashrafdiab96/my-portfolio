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

export type Decision = { title: string; choice: string; alternative: string; tradeOff: string }

export type Highlight = { figure: string; label: string }

/** The part of a project worth more than a bullet point. */
export type DeepDive = { title: string; body: string[]; points: TitledText[]; flow?: Flow }

/** How far a capability has got, so none is read as further along than it is. */
export type Availability = { status: string; detail: string }

export type CaseStudySlug = 'hive' | 'ads-manager' | 'minvo' | 'storytime'

export type CaseStudy = {
  slug: CaseStudySlug
  name: string
  kind: string
  /** One sentence for listings, search results and social previews. */
  summary: string
  /** What I did on it. Job titles and their dates live in experience.ts. */
  role: string
  period: string
  /** Public product page, when there is one. */
  link?: { label: string; href: string }
  /** What was team work, what was mine, and what is not claimed. */
  scope: string
  /** Verified facts only. */
  highlights: Highlight[]
  overview: string[]
  problem: string[]
  responsibilities: string[]
  challenges: TitledText[]
  flow: Flow
  approach: string[]
  deepDive: DeepDive
  decisions: Decision[]
  safeguards: TitledText[]
  availability?: Availability[]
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
