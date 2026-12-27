/** Single source for identity, contact details and links. */
export const profile = {
  name: 'Ashraf Diab',
  title: 'Senior Full Stack Engineer & Applied AI Engineer',
  intro:
    'I build production SaaS end to end, and the AI systems that work inside it: agent workflows, MCP servers and LLM features that keep a person in control.',
  description:
    'Ashraf Diab is a Senior Full Stack Engineer & Applied AI Engineer building production SaaS, AI agent workflows, MCP servers and advertising automation with TypeScript, NestJS, React and Next.js.',
  siteUrl: 'https://ashrafdiab.com',
  email: 'ashraf.diab22.ad@gmail.com',
  location: 'Cairo, Egypt',
  availability: 'Open to international remote roles and relocation',
  timeZone: 'UTC+2, UTC+3 in summer',
  languages: 'Arabic (native), English (fluent)',
  /** The URL is public and already shared: replace the file, never the path. */
  cv: {
    href: '/ashraf-diab-cv.pdf',
    fileName: 'Ashraf Diab - CV.pdf',
    /** Shown beside the link so an older file is never presented as current. */
    edition: 'December 2026 edition',
  },
  socials: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ashraf-diab/' },
    { label: 'GitHub', href: 'https://github.com/ashrafdiab96' },
    { label: 'X', href: 'https://x.com/ashrafdiab6' },
  ],
} as const

export const achievements = [
  {
    figure: '6+',
    label: 'years building production web software, from ERP systems to AI SaaS',
  },
  {
    figure: '5→1',
    label: 'Python microservices migrated into a single TypeScript monorepo',
  },
  {
    figure: '2',
    label: 'MCP servers built, opening Minvo and Storytime to AI assistants',
  },
  {
    figure: '4',
    label: 'ad platforms integrated: Google (including YouTube), Meta, TikTok and LinkedIn',
  },
  {
    figure: '5',
    label: 'social networks in my account connection and publishing work, from Facebook to YouTube',
  },
]

export const capabilities = [
  {
    title: 'AI agents and LLM features',
    body: 'Tool calling, structured outputs and approval steps, built as product features with defined limits.',
  },
  {
    title: 'Model Context Protocol',
    body: 'MCP servers that let AI assistants use a SaaS product through typed, bounded tools.',
  },
  {
    title: 'Full stack SaaS',
    body: 'React and Next.js interfaces on NestJS services, sharing one set of type-safe contracts.',
  },
  {
    title: 'Architecture and migration',
    body: 'Monorepos, service boundaries, and moving legacy systems without stopping the product.',
  },
  {
    title: 'Advertising automation',
    body: 'Campaign creation, publishing, conversion tracking and reporting across the major ad networks.',
  },
  {
    title: 'Security and reliability',
    body: 'Security testing, remediation, real-database tests and tracing in production.',
  },
]
