/** Used in production work. Anything still being learned goes in `learning`,
 *  and the two lists must not overlap. */
export const skillGroups = [
  {
    label: 'Applied AI engineering',
    items: ['LLM integration', 'Prompt engineering', 'Structured outputs', 'Tool calling', 'AI media generation workflows'],
  },
  {
    label: 'AI agents and agentic systems',
    items: ['Model Context Protocol servers', 'Agent-powered workflows', 'Human-in-the-loop approval', 'Workflow automation'],
  },
  {
    label: 'Frontend',
    items: ['React', 'Next.js', 'TypeScript', 'Vite', 'Redux Toolkit', 'Tailwind CSS', 'Material UI'],
  },
  {
    label: 'Backend',
    items: ['Node.js', 'NestJS', 'Express.js', 'tRPC', 'GraphQL', 'REST APIs', 'Bun', 'PHP', 'Laravel'],
  },
  {
    label: 'Architecture and system design',
    items: ['Monorepos (Turborepo)', 'Microservices', 'Event-driven architecture', 'Type-safe contracts (Zod)', 'Background jobs (Trigger.dev)'],
  },
  {
    label: 'Databases',
    items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Drizzle ORM', 'Prisma', 'Mongoose'],
  },
  {
    label: 'Testing and quality',
    items: ['Vitest', 'Jest', 'Integration tests on a real database', 'Code review'],
  },
  {
    label: 'Security',
    items: ['Penetration testing', 'Finding triage and remediation', 'SSO integration (Google, Facebook, Apple)'],
  },
  {
    label: 'DevOps and observability',
    items: ['Docker', 'GitHub Actions', 'GCP', 'Vercel', 'OpenTelemetry', 'Axiom', 'PostHog'],
  },
  {
    label: 'Social and advertising integrations',
    items: ['Google Ads (including YouTube)', 'Meta Ads', 'TikTok Ads', 'LinkedIn Ads', 'Conversion tracking', 'Social account connections (OAuth)', 'Social publishing'],
  },
]

export const learning = {
  programme: 'AI Engineering: AI Workflows for Software Engineers',
  items: ['LangChain', 'LangGraph', 'Langfuse', 'Retrieval-augmented generation (RAG)', 'pgvector', 'Multi-agent orchestration', 'ReAct agents', 'LLM evaluations', 'Python and FastAPI for AI', 'Kubernetes'],
}

/** Scrolls past on the homepage. */
export const headlineSkills = [
  'TypeScript', 'AI Agents', 'NestJS', 'MCP', 'React', 'Next.js', 'Tool Calling',
  'tRPC', 'PostgreSQL', 'Monorepos', 'OpenTelemetry', 'Ads APIs',
]
