import type { CaseStudy } from '../types'

export const minvo: CaseStudy = {
  slug: 'minvo',
  name: 'Minvo',
  kind: 'AI-powered video editing and social media platform',
  summary:
    'Moving a live video SaaS from five Python services to one TypeScript monorepo, while adding social publishing, an MCP server and a security review.',
  role: 'Full Stack Developer, then Senior Full Stack Engineer & Applied AI Engineer',
  period: '2026 – present',
  link: { label: 'Visit minvo.pro', href: 'https://www.minvo.pro/' },
  scope:
    'Minvo is a commercial product built by a team. The work described here is what I contributed as an engineer on it.',
  overview: [
    'Minvo turns long-form video into short clips that are ready to publish. Customers import a video, review and edit the clips, connect their social accounts and post.',
    'I work across the whole product: services, APIs, the React application, integrations and production reliability.',
  ],
  problem: [
    'Part of the backend was five legacy Python/Flask microservices. Type safety, testing and development workflow all suffer when a product is split across languages and services.',
    'A migration like this also has to happen while customers keep using the product.',
  ],
  responsibilities: [
    'Migrated the five Flask services into a NestJS monorepo.',
    'Built type-safe APIs with tRPC, Zod and Drizzle ORM, and the React features that use them.',
    'Worked on social account connections, content publishing and posting integrations.',
    'Developed the Minvo MCP server.',
    'Moved the clips page from a list of cards to a three-pane editor.',
    'Ran penetration testing, defined fix plans and reviewed the remediation of 20 findings.',
  ],
  challenges: [
    {
      title: 'Behaviour that only exists in code',
      body: 'Legacy services accumulate rules nobody wrote down. A migration has to find them before it replaces them.',
    },
    {
      title: 'Types that end at the network',
      body: 'When services use different languages, a contract between them is only as reliable as the effort spent keeping both sides in step.',
    },
    {
      title: 'Third-party accounts',
      body: 'Social platforms expire tokens, limit requests and process uploads asynchronously. Publishing has to be honest about all three.',
    },
  ],
  flow: {
    caption: 'The migration path, from separate services to shared contracts.',
    stages: [
      { title: 'Before', nodes: [{ label: 'Five Flask services' }] },
      { title: 'Contract', nodes: [{ label: 'Zod schemas' }, { label: 'tRPC routers' }] },
      { title: 'Service', nodes: [{ label: 'NestJS services' }, { label: 'Drizzle ORM' }] },
      { title: 'Verify', nodes: [{ label: 'Real-database tests', gate: true }, { label: 'Tracing', gate: true }] },
      { title: 'Used by', nodes: [{ label: 'React app' }, { label: 'Background jobs' }, { label: 'MCP server' }] },
    ],
  },
  approach: [
    'Contracts came first. Each capability was described as input and output schemas, then implemented behind a thin router and a service holding the logic. The frontend uses the same types.',
    'Tests run against a real database, so queries, constraints and migrations are exercised with the code. OpenTelemetry tracing, added through a decorator, shows how a request behaves once it is deployed.',
  ],
  decisions: [
    {
      title: 'One monorepo',
      choice: 'Services, frontend, background workers and shared packages live together, using Turborepo and Bun.',
      tradeOff: 'Builds and ownership need more discipline. A contract change and its consumers can be reviewed in one place.',
    },
    {
      title: 'Thin routers, thick services',
      choice: 'Routers validate and delegate. Logic stays in services.',
      tradeOff: 'More files for simple endpoints, but the logic can be tested and reused without going through HTTP.',
    },
    {
      title: 'Real database in tests',
      choice: 'Integration tests use a database rather than mocks.',
      tradeOff: 'Slower than unit tests, and they catch the query and constraint errors that mocks hide.',
    },
  ],
  safeguards: [
    { title: 'Security', body: 'Penetration testing produced 20 findings across APIs and services, which were prioritised, fixed and reviewed.' },
    { title: 'Validation', body: 'Inputs and outputs are checked against schemas at the API boundary.' },
    { title: 'Observability', body: 'OpenTelemetry, Axiom and PostHog support debugging and root cause analysis.' },
  ],
  results: [
    'Five Python/Flask microservices replaced by one TypeScript/NestJS monorepo.',
    '20 security findings remediated.',
    'Clip review and editing brought into a single three-pane workspace.',
    'An MCP server that lets AI assistants use Minvo.',
  ],
  stack: ['TypeScript', 'NestJS', 'React', 'Vite', 'tRPC', 'Zod', 'Drizzle ORM', 'Turborepo', 'Bun', 'Trigger.dev', 'OpenTelemetry'],
}
