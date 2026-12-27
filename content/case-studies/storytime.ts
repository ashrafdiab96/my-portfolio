import type { CaseStudy } from '../types'

export const storytime: CaseStudy = {
  slug: 'storytime',
  name: 'Storytime',
  kind: 'AI-powered video creation platform',
  summary:
    'AI workflows from script to export, an MCP server, and an AppSumo integration that replaced manual activations and refunds.',
  role: 'Full Stack Developer, then Senior Full Stack Engineer & Applied AI Engineer',
  period: '2026 – present',
  link: { label: 'Visit storytime.you', href: 'https://www.storytime.you/' },
  scope:
    'Storytime is a commercial product from the team behind Minvo. This page covers the integrations and AI features I worked on.',
  overview: [
    'Storytime is a content marketing studio for founders and consultants. It helps them turn an idea into scripts, videos and posts.',
    'My work covers LLM-powered features, the MCP server that opens the product to AI assistants, and the licensing integration that lets AppSumo customers in.',
  ],
  problem: [
    'Creating a video involves several generated steps, and each one depends on the last. The product has to turn model output into something it can store, render and export.',
    'On the commercial side, AppSumo purchases and refunds were being processed by hand. That is slow for the customer and easy to get wrong.',
  ],
  responsibilities: [
    'Built LLM-powered features with tool calling and structured outputs.',
    'Worked on script, video creation and export integrations.',
    'Developed the Storytime MCP server.',
    'Implemented and deployed the AppSumo licensing integration.',
    'Worked on social media and other third-party integrations.',
  ],
  challenges: [
    {
      title: 'Money events arrive from outside',
      body: 'A licence can be bought, changed or refunded without the customer opening the product. The account has to match the licence whatever order things happen in.',
    },
    {
      title: 'Output the product can use',
      body: 'A script is only useful to the next step if its structure is predictable, however the model chose to phrase it.',
    },
    {
      title: 'A second kind of user',
      body: 'An AI assistant calling a tool has no screen to look at. Tool names, inputs and errors have to carry all the meaning.',
    },
  ],
  flow: {
    caption: 'AppSumo licensing, from purchase or refund to account access.',
    stages: [
      { title: 'Customer', nodes: [{ label: 'Buys a deal' }, { label: 'Requests a refund' }] },
      { title: 'AppSumo', nodes: [{ label: 'Licensing API' }] },
      { title: 'Check', nodes: [{ label: 'Licence validated', gate: true }] },
      { title: 'Storytime', nodes: [{ label: 'Licence updated' }] },
      { title: 'Account', nodes: [{ label: 'Access activated' }, { label: 'Access withdrawn' }] },
    ],
  },
  approach: [
    'The licensing integration is built on the AppSumo licensing API. It carries deal activations and refunds through to the customer’s Storytime account, so nobody has to copy details between the two systems.',
    'AI features follow the same principle as the rest of the product: the model produces structured data, the application validates it, and only then does it become a script, a video or an export.',
  ],
  decisions: [
    {
      title: 'Automate refunds along with activations',
      choice: 'Both directions of the licence lifecycle are handled by the integration.',
      tradeOff: 'Withdrawing access automatically needs more care than granting it. Leaving refunds manual would have kept the least pleasant half of the work.',
    },
    {
      title: 'MCP for AI assistants',
      choice: 'Product capabilities are exposed through a standard protocol.',
      tradeOff: 'It is one more public interface to maintain, and it works with any assistant that supports the protocol.',
    },
    {
      title: 'Structured model output',
      choice: 'Generated content follows a schema.',
      tradeOff: 'Less freedom for the model, and far fewer surprises for rendering and export.',
    },
  ],
  safeguards: [
    { title: 'Licence checks', body: 'Access follows the state of the licence, including after a refund.' },
    { title: 'Validated output', body: 'Generated content is checked before later steps use it.' },
    { title: 'End-to-end validation', body: 'LLM features were tested through the complete workflow.' },
  ],
  results: [
    'AppSumo deal activation and refunds automated, replacing a manual process.',
    'An MCP server that lets AI assistants use Storytime.',
    'LLM-powered features shipped in a production SaaS product.',
  ],
  stack: ['TypeScript', 'Next.js', 'React', 'MCP', 'LLM tool calling', 'AppSumo licensing API'],
}
