import type { YearMonth } from './types'

export type Role = {
  title: string
  start: YearMonth
  /** Omitted for the current role. */
  end?: YearMonth
}

export type Employer = {
  company: string
  context: string
  /** Newest first. */
  roles: Role[]
  highlights: string[]
  stack: string[]
}

export const experience: Employer[] = [
  {
    company: 'Minvo',
    context: 'Remote. US-based company behind Minvo and Storytime.',
    roles: [
      {
        title: 'Senior Full Stack Engineer & Applied AI Engineer',
        start: '2026-09',
      },
      { title: 'Full Stack Developer', start: '2026-01', end: '2026-08' },
    ],
    highlights: [
      'Migrated five legacy Python/Flask microservices into a TypeScript and NestJS monorepo with shared contracts.',
      'Built the AI-powered Ads Manager in Hive, the company’s multi-agent workforce platform, covering Google, YouTube, Meta, TikTok and LinkedIn Ads.',
      'Developed MCP servers for Minvo and Storytime, so AI assistants can use both products.',
      'Ran penetration testing on Minvo and led remediation of the 20 findings it produced.',
      'Automated Storytime’s AppSumo deal activations and refunds, which had been handled by hand.',
    ],
    stack: ['TypeScript', 'NestJS', 'React', 'tRPC', 'Drizzle ORM', 'MCP', 'OpenTelemetry'],
  },
  {
    company: 'Link TSP',
    context: 'Enterprise e-commerce and ERP for major regional brands.',
    roles: [
      { title: 'Senior Full Stack Developer', start: '2025-01', end: '2025-12' },
      { title: 'Full Stack Developer', start: '2023-08', end: '2024-12' },
    ],
    highlights: [
      'Architected and delivered more than five e-commerce platforms and enterprise applications, for brands including La Poire, Concrete, Al Morshedy and Etoile.',
      'Designed the React and TypeScript architecture for ERP applications, including admin dashboards and API integration.',
      'Improved performance by up to 30% through server rendering, caching, lazy loading and code splitting.',
      'Mentored junior engineers and managed code reviews and production releases.',
    ],
    stack: ['React', 'Next.js', 'TypeScript', 'GraphQL', 'Redux Toolkit', 'Node.js'],
  },
  {
    company: 'Mishkatnour Foundation',
    context: 'Cultural and educational foundation.',
    roles: [{ title: 'Full Stack Developer', start: '2021-08', end: '2023-07' }],
    highlights: [
      'Developed an ERP system covering accounting, inventory and HR.',
      'Redesigned the foundation’s website, improving load time by 35%.',
      'Delivered more than 15 features for its educational platform.',
    ],
    stack: ['Laravel', 'PHP', 'MySQL', 'React'],
  },
  {
    company: 'F&D Engineering',
    context: 'Engineering and construction firm.',
    roles: [{ title: 'Full Stack Developer', start: '2020-08', end: '2021-07' }],
    highlights: [
      'Built an HR management system that automated employee records.',
      'Built a task management dashboard that improved operational efficiency by 20%.',
      'Launched the corporate website.',
    ],
    stack: ['Laravel', 'Next.js', 'MySQL'],
  },
]

export const education = [
  {
    title: 'BEng, Electrical Engineering',
    place: 'Zagazig University',
    period: '2014 – 2019',
  },
  {
    title: 'Full Stack Development Diploma',
    place: 'Route Academy',
    period: '2019 – 2020',
  },
]
