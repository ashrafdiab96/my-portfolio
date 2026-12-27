import type { CaseStudy } from '../types'

export const storytime: CaseStudy = {
  slug: 'storytime',
  name: 'Storytime',
  kind: 'AI-powered video creation platform',
  summary:
    'AI-powered workflows spanning script generation, video creation and export, an MCP server, and an AppSumo integration that replaced manual activations and refunds.',
  role: 'Full stack and applied AI engineer on the product team',
  period: '2026 – present',
  link: { label: 'Visit storytime.you', href: 'https://www.storytime.you/' },
  scope:
    'Storytime is a commercial product from the team behind Minvo. This page covers the AI features and integrations I worked on. It does not present the underlying video generation engine as my own work.',
  highlights: [
    { figure: 'Script→export', label: 'contributed to AI-powered workflows across script generation, video creation and export' },
    { figure: 'MCP', label: 'server that opens the product to AI assistants' },
    { figure: 'AppSumo', label: 'deal activation and refunds automated, replacing manual work' },
  ],
  overview: [
    'Storytime is a content marketing studio for founders and consultants. It is used to create videos, images and LinkedIn posts.',
    'I contributed to AI-powered workflows spanning script generation, video creation and export, including exposing product capabilities through MCP. I also built the licensing integration that lets AppSumo customers in.',
  ],
  problem: [
    'Creating a video with AI takes several generated steps, each depending on the last. Model output has to become something a product can store, render and export.',
    'On the commercial side, AppSumo purchases and refunds were processed by hand. That is slow for the customer and easy to get wrong.',
  ],
  responsibilities: [
    'Built LLM-powered features with tool calling and structured outputs.',
    'Contributed to script generation, video creation and export integrations.',
    'Developed the Storytime MCP server.',
    'Implemented and deployed the AppSumo licensing integration.',
    'Worked on social media and other third-party integrations.',
    'Took features from design to production, and validated them end to end.',
  ],
  challenges: [
    {
      title: 'Output the product can use',
      body: 'A script is only useful to the next step if its structure is predictable, however the model chose to phrase it.',
    },
    {
      title: 'A second kind of user',
      body: 'An AI assistant calling a tool has no screen to look at. Tool names, inputs and errors have to carry all the meaning.',
    },
    {
      title: 'Money events arrive from outside',
      body: 'A licence can be bought, changed or refunded without the customer opening the product. The product has to keep up with changes it did not start.',
    },
  ],
  flow: {
    caption: 'AI video creation, from a customer’s idea to an exported video.',
    stages: [
      { title: 'Start', nodes: [{ label: 'Storytime app' }, { label: 'AI assistant over MCP' }] },
      { title: 'Write', nodes: [{ label: 'LLM generates the script' }] },
      { title: 'Check', nodes: [{ label: 'Structured output', gate: true }] },
      { title: 'Create', nodes: [{ label: 'Video creation' }] },
      { title: 'Deliver', nodes: [{ label: 'Export' }, { label: 'Social integrations' }] },
    ],
  },
  approach: [
    'Structure matters most in a chain like script, video and export, where each step has to be able to use the one before it. The LLM features therefore return structured outputs, and use tool calling where the model needs to act.',
    'The MCP server exposes product capabilities to assistants. The same work can start in the app or in a conversation.',
  ],
  deepDive: {
    title: 'Licensing without manual work',
    body: [
      'AppSumo sells lifetime deals for software. Before the integration, someone had to activate each deal and handle each refund by hand. I implemented and deployed the integration, built on the AppSumo licensing API.',
    ],
    flow: {
      caption: 'AppSumo licensing, from purchase or refund to the customer’s account.',
      stages: [
        { title: 'Customer', nodes: [{ label: 'Buys a deal' }, { label: 'Requests a refund' }] },
        { title: 'AppSumo', nodes: [{ label: 'Licensing API' }] },
        { title: 'Storytime', nodes: [{ label: 'Licensing integration' }] },
        { title: 'Account', nodes: [{ label: 'Deal activated' }, { label: 'Refund handled' }] },
      ],
    },
    points: [
      {
        title: 'Two systems, one truth',
        body: 'AppSumo knows who paid. Storytime knows who has access. The integration exists to stop those two from disagreeing.',
      },
      {
        title: 'Refunds deserve equal care',
        body: 'An activation that fails gets reported within minutes. A refund that fails quietly leaves access open, and nobody complains.',
      },
    ],
  },
  decisions: [
    {
      title: 'Automate refunds along with activations',
      choice: 'The integration handles both directions of the licence lifecycle.',
      alternative: 'Automate activation and keep refunds manual.',
      tradeOff: 'Removing access needs more care than granting it. Leaving it manual would have kept half of the work.',
    },
    {
      title: 'MCP for AI assistants',
      choice: 'Product capabilities are exposed through a standard protocol.',
      alternative: 'A custom integration for each assistant.',
      tradeOff: 'It is one more public interface to secure and maintain, and it works with any assistant that supports the protocol.',
    },
    {
      title: 'Structured model output',
      choice: 'LLM-powered features use structured outputs.',
      alternative: 'Extract what is needed from free text.',
      tradeOff: 'Structure gives a model less freedom. It also makes the result usable by the next step.',
    },
  ],
  safeguards: [
    { title: 'Licensing', body: 'Activations and refunds run through the AppSumo licensing API instead of manual steps.' },
    { title: 'Structured output', body: 'A predictable structure means generated content can be checked before it is used.' },
    { title: 'End-to-end validation', body: 'LLM features were tested through the complete workflow, not only prompt by prompt.' },
  ],
  results: [
    'AppSumo deal activation and refunds automated, replacing a manual process.',
    'An MCP server that lets AI assistants use Storytime.',
    'LLM-powered features shipped in a production SaaS product.',
  ],
  stack: ['TypeScript', 'Next.js', 'React', 'MCP', 'LLM tool calling', 'Structured outputs', 'AppSumo licensing API'],
}
