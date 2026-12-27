import type { CaseStudy } from '../types'

export const hive: CaseStudy = {
  slug: 'hive',
  name: 'Hive',
  kind: 'AI agent and multi-agent workforce platform',
  summary:
    'An internal platform where AI agents and people share communication, support, engineering and marketing work.',
  role: 'Senior Full Stack Engineer & Applied AI Engineer',
  period: '2026 – present',
  scope:
    'Hive is built by a team, and I am one of its engineers. This page describes the platform for context and is specific about the parts I worked on.',
  overview: [
    'Hive is the multi-agent workforce platform used inside Minvo. It brings communication, customer support, engineering and marketing workflows into one place, and gives AI agents defined jobs within them.',
    'My work on Hive centres on AI-powered workflows and on the integrations that connect it to other systems. The largest piece is the Ads Manager, which has its own case study.',
  ],
  problem: [
    'Operational work at a SaaS company is spread across separate tools. A support question can turn into an engineering task and then a release, and each step loses context when it moves to a different product.',
    'Language models can take on parts of that work, but only when they can reach the right tools and when someone can see and stop what they do.',
  ],
  responsibilities: [
    'Built LLM-powered workflows using tool calling and structured outputs.',
    'Built human-in-the-loop approval into AI workflows.',
    'Developed integrations between Hive, Minvo and Storytime.',
    'Contributed AI-assisted workflows for customer support, software development, code review and deployment, as part of the platform team.',
    'Developed and shipped the Ads Manager.',
  ],
  challenges: [
    {
      title: 'Model output is not a contract',
      body: 'A workflow that passes free text from one step to the next fails in ways that are hard to see. Structured output gives each step something it can check.',
    },
    {
      title: 'Autonomy has to be earned per action',
      body: 'Summarising a conversation and changing a live system carry very different risks. One approval rule for everything would be either too slow or too loose.',
    },
    {
      title: 'Many tools, one platform',
      body: 'Each external system brings its own authentication, limits and failure modes. The agents should not need to know about any of them.',
    },
  ],
  flow: {
    caption: 'How an agent-powered task with human approval moves through the platform.',
    stages: [
      { title: 'Request', nodes: [{ label: 'Support' }, { label: 'Engineering' }, { label: 'Marketing' }] },
      { title: 'Agent', nodes: [{ label: 'LLM with a defined job' }, { label: 'Structured output' }] },
      { title: 'Checkpoint', nodes: [{ label: 'Human approval', gate: true }] },
      { title: 'Tools', nodes: [{ label: 'Internal tools' }, { label: 'Connected products' }] },
      { title: 'Outcome', nodes: [{ label: 'Work completed' }, { label: 'Visible to the team' }] },
    ],
  },
  approach: [
    'The AI workflows combine tool calling, structured outputs and human approval. The principle behind that combination is simple: a model is good at proposing, and the system around it should make its proposals easy to check.',
    'Integrations were specified before they were built, using product requirements and technical design records. AI coding agents then worked against those specifications under supervision, with architecture, security and test coverage reviewed by a person.',
  ],
  decisions: [
    {
      title: 'Structured outputs between steps',
      choice: 'LLM workflows use structured outputs rather than relying on free text.',
      tradeOff: 'Schemas need upkeep and an invalid response has to be handled explicitly. In return, failures are easier to trace to the step that caused them.',
    },
    {
      title: 'Approval as part of the workflow',
      choice: 'AI workflows include human-in-the-loop approval steps.',
      tradeOff: 'It adds waiting time. It also makes it reasonable to let agents prepare work that would be too risky to automate fully.',
    },
    {
      title: 'Specification before generation',
      choice: 'Design documents came first, including for work done with AI coding agents.',
      tradeOff: 'Slower to start, but reviewers have something concrete to check generated code against.',
    },
  ],
  safeguards: [
    { title: 'Defined tools', body: 'Tool calling gives an agent named actions with known inputs, which are easier to review than open-ended access.' },
    { title: 'Human control', body: 'Approval steps keep a person involved in AI-assisted work.' },
    { title: 'Regression testing', body: 'Regression testing covered approximately 70–80% of the scenarios identified for integrations across Hive, Minvo and Storytime.' },
  ],
  results: [
    'The Ads Manager shipped to production inside Hive in November 2026.',
    'As part of the Hive platform team, I helped reduce manual work with AI-powered workflows for customer support, software development, ad campaigns, code review and deployment.',
  ],
  stack: ['TypeScript', 'LLM integration', 'Tool calling', 'Structured outputs', 'Human-in-the-loop approval'],
}
