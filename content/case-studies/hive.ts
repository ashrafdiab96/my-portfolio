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
    'Added human approval steps to workflows that act on something outside the platform.',
    'Developed integrations between Hive, Minvo and Storytime.',
    'Contributed AI-assisted workflows for customer support, software development, code review and deployment, as part of the platform team.',
    'Developed and shipped the Ads Manager.',
  ],
  challenges: [
    {
      title: 'Model output is not a contract',
      body: 'A workflow that passes free text from one step to the next fails in ways that are hard to see. Each step needs output it can validate before it acts.',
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
    caption: 'How an agent-powered task moves through the platform.',
    stages: [
      { title: 'Request', nodes: [{ label: 'Support' }, { label: 'Engineering' }, { label: 'Marketing' }] },
      { title: 'Agent', nodes: [{ label: 'LLM with a defined job' }, { label: 'Structured output' }] },
      { title: 'Checkpoint', nodes: [{ label: 'Output validated', gate: true }, { label: 'Person approves', gate: true }] },
      { title: 'Tools', nodes: [{ label: 'Internal tools' }, { label: 'Connected products' }] },
      { title: 'Outcome', nodes: [{ label: 'Work completed' }, { label: 'Visible to the team' }] },
    ],
  },
  approach: [
    'Workflows are made of small steps with typed inputs and outputs. The model decides what to propose; ordinary code decides whether the proposal is valid and what happens next.',
    'Integrations were specified before they were built, using product requirements and technical design records. AI coding agents then worked against those specifications under supervision, with architecture, security and test coverage reviewed by a person.',
  ],
  decisions: [
    {
      title: 'Structured outputs between steps',
      choice: 'Model responses are parsed against a schema before anything uses them.',
      tradeOff: 'Schemas need upkeep and an invalid response has to be handled explicitly. In return, failures appear at the step that caused them.',
    },
    {
      title: 'Approval as part of the workflow',
      choice: 'A person confirms consequential actions inside the workflow itself.',
      tradeOff: 'It adds waiting time. It also makes it reasonable to let agents prepare work that would be too risky to automate fully.',
    },
    {
      title: 'Specification before generation',
      choice: 'Design documents came first, including for work done with AI coding agents.',
      tradeOff: 'Slower to start, but reviewers have something concrete to check generated code against.',
    },
  ],
  safeguards: [
    { title: 'Defined tools', body: 'Agents act through tool calls with known inputs, not open-ended access.' },
    { title: 'Human control', body: 'Consequential actions wait for a person.' },
    { title: 'Regression testing', body: 'Integrations across Hive, Minvo and Storytime were covered by regression scenarios.' },
  ],
  results: [
    'The Ads Manager shipped to production inside Hive in November 2026.',
    'AI-powered workflows reduced manual work across support, development, code review and deployment.',
  ],
  stack: ['TypeScript', 'LLM integration', 'Tool calling', 'Structured outputs', 'Human-in-the-loop approval'],
}
