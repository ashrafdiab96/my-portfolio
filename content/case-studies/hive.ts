import type { CaseStudy } from '../types'

export const hive: CaseStudy = {
  slug: 'hive',
  name: 'Hive',
  kind: 'AI agent and multi-agent workforce platform',
  summary:
    'An internal platform where AI agents and people share support, engineering and marketing work, with approval built into the workflow.',
  role: 'Engineer on the platform team: AI workflows, integrations and the Ads Manager',
  period: '2026 – present',
  scope:
    'Hive is built by a team, and I am one of its engineers. The platform is described for context. “My role” lists what I worked on myself.',
  highlights: [
    { figure: '3', label: 'workspaces brought together on one internal platform' },
    { figure: 'Nov 2026', label: 'Ads Manager shipped to production inside Hive' },
    { figure: '70–80%', label: 'of identified integration scenarios covered by regression tests, approximately' },
  ],
  overview: [
    'Hive is the multi-agent workforce platform used inside Minvo. It brings together communication, customer support, engineering and marketing work that would otherwise sit in tools such as Slack and Intercom, and gives AI agents defined jobs within it.',
    'My work centres on LLM-powered workflows, and on the integrations that connect Hive to Minvo and Storytime. The largest piece is the Ads Manager, which has its own case study.',
  ],
  problem: [
    'A support question can turn into an engineering task and then a release. Each step loses context when it moves to a different product.',
    'Language models can take on parts of that work, but only when they can reach the right tools, and when someone can see and stop what they do.',
  ],
  responsibilities: [
    'Built LLM-powered workflows using tool calling and structured outputs.',
    'Built human-in-the-loop approval into AI workflows.',
    'Led specification-driven development of integrations between Hive, Minvo and Storytime.',
    'Developed and shipped the Ads Manager.',
    'With the platform team: AI-assisted workflows for customer support, software development, code review and deployment.',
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
      title: 'Different teams, one platform',
      body: 'Support, engineering and marketing work at different speeds and tolerate different mistakes. The workflows differ, while the way an agent asks for approval should not.',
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
    'The workflows combine three things. Tool calling limits an agent to named actions with known inputs. Structured outputs make each result checkable by code. Approval puts a person in front of the steps that matter.',
    'A model is good at proposing. The system around it has to make its proposals easy to check and easy to refuse.',
  ],
  deepDive: {
    title: 'Building with AI coding agents',
    body: [
      'I led the integrations across Hive, Minvo and Storytime using supervised AI coding agents. The agents write code quickly, so the engineering effort moves to what comes before and after it.',
    ],
    points: [
      {
        title: 'Before: a specification',
        body: 'Product requirements and a technical design record set the behaviour, the boundaries and the failure cases before any code exists.',
      },
      {
        title: 'During: supervision',
        body: 'Agents work against the specification. Architecture stays a human decision, and I oversee the quality of the implementation.',
      },
      {
        title: 'After: evidence',
        body: 'Security review and regression tests decide whether a change is done. A convincing explanation from the agent does not.',
      },
    ],
  },
  decisions: [
    {
      title: 'Structured outputs between steps',
      choice: 'LLM workflows use structured outputs.',
      alternative: 'Pass text along and let the next prompt interpret it.',
      tradeOff: 'Schemas need upkeep, and an invalid response has to be handled. In return, a failure points to the step that caused it.',
    },
    {
      title: 'Approval inside the workflow',
      choice: 'Human approval is a step of the workflow itself.',
      alternative: 'Let agents act, and review the results afterwards.',
      tradeOff: 'It adds waiting time. It also makes it reasonable to let agents prepare work that would be too risky to automate fully.',
    },
    {
      title: 'Specification before generation',
      choice: 'Design documents came first, including for work done with AI coding agents.',
      alternative: 'Prompt towards a working version and tidy it up.',
      tradeOff: 'Slower to start. Reviewers get something concrete to check generated code against.',
    },
  ],
  safeguards: [
    { title: 'Defined tools', body: 'An agent gets named actions with known inputs, which are easier to review than open-ended access.' },
    { title: 'Human control', body: 'Approval steps keep a person involved in AI-assisted work.' },
    { title: 'Regression testing', body: 'Tests covered approximately 70–80% of the scenarios identified for integrations across the three products.' },
  ],
  results: [
    'The Ads Manager shipped to production inside Hive in November 2026.',
    'As a team, we reduced manual work in customer support, software development, ad campaigns, code review and deployment.',
    'Hive, Minvo and Storytime are connected through integrations built from written specifications.',
  ],
  stack: ['TypeScript', 'LLM integration', 'Tool calling', 'Structured outputs', 'Human-in-the-loop approval', 'AI coding agents'],
}
