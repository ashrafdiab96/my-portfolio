import type { CaseStudy } from '../types'

export const minvo: CaseStudy = {
  slug: 'minvo',
  name: 'Minvo',
  kind: 'AI-powered video editing and social media platform',
  summary:
    'Moving a live video SaaS from five Python services to one TypeScript monorepo, while connecting it to five social networks, AI assistants and a security review.',
  role: 'Full stack engineer on the product team: services, APIs, React and integrations',
  period: '2026 – present',
  link: { label: 'Visit minvo.pro', href: 'https://www.minvo.pro/' },
  scope:
    'Minvo is a commercial product built by a team. “My role” lists what I contributed as an engineer on it.',
  highlights: [
    { figure: '5→1', label: 'Python/Flask microservices migrated into one TypeScript monorepo' },
    { figure: '5', label: 'social networks: Facebook, Instagram, TikTok, LinkedIn and YouTube' },
    { figure: 'Security', label: 'testing and remediation across APIs and services, from finding to reviewed fix' },
  ],
  overview: [
    'Minvo turns long-form video into short clips that are ready to publish. Customers import a video, review and edit the clips, connect their social accounts and post.',
    'I work across the whole product: services, APIs, the React application, social integrations and production reliability.',
  ],
  problem: [
    'Part of the backend was five legacy Python/Flask microservices beside a TypeScript application. Types stopped at every service boundary, and testing and development suffered for it.',
    'The migration also had to happen while customers kept using the product.',
  ],
  responsibilities: [
    'Migrated the five Flask services into a NestJS monorepo with shared contracts.',
    'Built type-safe APIs with tRPC, Zod and Drizzle ORM, and the React features that use them, including onboarding and authentication.',
    'Worked on social account connections, OAuth, media upload and content publishing.',
    'Developed the Minvo MCP server.',
    'Moved the clips page from a list of cards to a three-pane editor.',
    'Ran security testing across APIs and services, prioritised the findings, defined the fix plans and reviewed the remediation.',
    'Added OpenTelemetry tracing and Trigger.dev background jobs.',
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
      title: 'Work that outlives the request',
      body: 'Processing a video or publishing a post takes longer than anyone will wait for a page. The product has to show honest progress for work that is happening somewhere else.',
    },
  ],
  flow: {
    caption: 'From separate services to one monorepo with shared contracts.',
    stages: [
      { title: 'Before', nodes: [{ label: 'Five Flask services' }] },
      { title: 'Contract', nodes: [{ label: 'Zod schemas' }, { label: 'tRPC routers' }] },
      { title: 'Service', nodes: [{ label: 'NestJS services' }, { label: 'Drizzle ORM' }] },
      { title: 'Verify', nodes: [{ label: 'Real-database tests', gate: true }] },
      { title: 'In use', nodes: [{ label: 'React app' }, { label: 'Background jobs' }, { label: 'OpenTelemetry tracing' }] },
    ],
  },
  approach: [
    'Zod contracts define input and output, with thin routers in front of services that hold the logic. The frontend and backend share the same types, so a breaking change fails in the compiler and not in production.',
    'Tests run against a real database, so queries, constraints and migrations are exercised along with the code. Tracing is added through a decorator, which keeps it out of the business logic.',
  ],
  deepDive: {
    title: 'Social connections and publishing',
    body: [
      'A “Post” button hides most of the work. Behind it are five networks with different permissions, formats and limits, all of which can change without notice.',
      'I worked on connecting accounts and publishing to Facebook, Instagram, TikTok, LinkedIn and YouTube.',
    ],
    flow: {
      caption: 'Publishing a clip to a connected social account.',
      stages: [
        { title: 'Connect', nodes: [{ label: 'OAuth sign-in' }, { label: 'Permissions granted', gate: true }] },
        { title: 'Prepare', nodes: [{ label: 'Clip rendered' }, { label: 'Platform rules', gate: true }] },
        { title: 'Publish', nodes: [{ label: 'Media upload' }, { label: 'Platform processing' }] },
        { title: 'Track', nodes: [{ label: 'Posted, with link' }, { label: 'Failed, with reason' }] },
      ],
    },
    points: [
      {
        title: 'Connections expire',
        body: 'A token can lapse, or a customer can remove access from the network’s own settings. A connection therefore has a status, and an expired one asks to be reconnected before anything is posted.',
      },
      {
        title: 'Publishing is asynchronous',
        body: 'Networks accept a video first and process it later. A post moves through states, from scheduled to posting to posted or failed, instead of assuming that an accepted upload is a live post.',
      },
      {
        title: 'Retries need care',
        body: 'After a timeout, nobody knows whether the post went out. Trying again blindly can publish it twice, in public, on a customer’s account.',
      },
      {
        title: 'Every network has its own rules',
        body: 'LinkedIn posts as a person or as a page, YouTube needs a title and a visibility, and TikTok requires the user to confirm the post settings. A shared form cannot pretend these are the same.',
      },
    ],
  },
  decisions: [
    {
      title: 'One monorepo',
      choice: 'Services, frontend, background workers and shared packages live together, using Turborepo and Bun.',
      alternative: 'Keep the services separate and generate types between them.',
      tradeOff: 'Builds and ownership need more discipline. A contract change and everything that uses it can be reviewed in one place.',
    },
    {
      title: 'Thin routers, thick services',
      choice: 'Routers validate and delegate. Logic stays in services.',
      alternative: 'Write the logic in the route handler.',
      tradeOff: 'More files for simple endpoints, but the logic can be tested and reused without going through HTTP.',
    },
    {
      title: 'Real database in tests',
      choice: 'Integration tests run against a real database.',
      alternative: 'Mock the data layer.',
      tradeOff: 'Slower than unit tests. They catch the query and constraint errors that a mock would hide.',
    },
  ],
  safeguards: [
    { title: 'Security', body: 'I ran security testing across APIs and services, prioritised the findings by risk, defined the fixes and reviewed the result.' },
    { title: 'Validation', body: 'Inputs and outputs are checked against schemas at the API boundary.' },
    { title: 'Observability', body: 'OpenTelemetry, Axiom and PostHog support debugging and root cause analysis.' },
  ],
  results: [
    'Five Python/Flask microservices replaced by one TypeScript/NestJS monorepo.',
    'Security findings across APIs and services prioritised, fixed and reviewed.',
    'Clip review and editing brought into a single three-pane workspace.',
    'An MCP server that lets AI assistants use Minvo.',
  ],
  stack: ['TypeScript', 'NestJS', 'React', 'Vite', 'tRPC', 'Zod', 'Drizzle ORM', 'Turborepo', 'Bun', 'Trigger.dev', 'OAuth', 'MCP', 'OpenTelemetry'],
}
