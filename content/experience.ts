import type { YearMonth } from './types'

export type Role = {
  title: string
  start: YearMonth
  /** Omitted for the current role. */
  end?: YearMonth
  /** Only work whose date is known to fall inside this role. */
  highlights?: string[]
}

export type Employer = {
  company: string
  context: string
  /** Newest first. */
  roles: Role[]
  /** Work across the whole tenure, or whose date is not tied to one role. */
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
        highlights: [
          'Developed the AI-powered Ads Manager in Hive, the company’s multi-agent workforce platform, and shipped it to production in 2026. It covers Google Ads (including YouTube), Meta Ads, TikTok Ads and LinkedIn Ads.',
        ],
      },
      { title: 'Full Stack Developer', start: '2026-01', end: '2026-08' },
    ],
    highlights: [
      'Migrated five legacy Python/Flask microservices into a TypeScript and NestJS monorepo with shared contracts.',
      'Built type-safe APIs and the React features that use them, tested against a real database.',
      'Worked on social account connections and content publishing for Facebook, Instagram, TikTok, LinkedIn and YouTube.',
      'Developed MCP servers for Minvo and Storytime, so AI assistants can use both products.',
      'Ran security testing across Minvo’s APIs and services and led the remediation, from prioritising risks to reviewing the fixes.',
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

/** From the first role to the last. Never pair this with a single job title. */
export const tenure = ({ roles }: Employer) => ({
  start: roles[roles.length - 1].start,
  end: roles[0].end,
})

/** The short version of the path so far, for the About page. */
export const journey = [
  {
    period: '2014 – 2019',
    title: 'Electrical engineering',
    body: 'I took a bachelor’s degree in electrical engineering at Zagazig University.',
  },
  {
    period: '2019 – 2020',
    title: 'Into software',
    body: 'I retrained through a full stack development diploma, and started my first developer job in August 2020.',
  },
  {
    period: '2020 – 2023',
    title: 'Business systems',
    body: 'I built HR and ERP systems in Laravel and React, covering accounting, inventory and employee records.',
  },
  {
    period: '2023 – 2025',
    title: 'Enterprise e-commerce',
    body: 'I delivered storefronts and enterprise applications for major regional brands, was promoted to senior, and mentored junior engineers.',
  },
  {
    period: '2026 – present',
    title: 'SaaS and applied AI',
    body: 'I moved to production SaaS at Minvo: first services, APIs and migrations, then agents, MCP servers and AI features.',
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
