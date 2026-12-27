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
    'Storytime is a content marketing studio for founders and consultants. It is used to create videos, images and LinkedIn posts.',
    'My work covers LLM-powered features, the MCP server that opens the product to AI assistants, and the licensing integration that lets AppSumo customers in.',
  ],
  problem: [
    'Creating a video with AI usually involves several generated steps, each depending on the last. Model output has to become something a product can store, render and export.',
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
      body: 'A licence can be bought, changed or refunded without the customer opening the product. The product has to keep up with changes it did not start.',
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
    caption: 'AppSumo licensing, from purchase or refund to the customer’s account.',
    stages: [
      { title: 'Customer', nodes: [{ label: 'Buys a deal' }, { label: 'Requests a refund' }] },
      { title: 'AppSumo', nodes: [{ label: 'Licensing API' }] },
      { title: 'Storytime', nodes: [{ label: 'Licensing integration' }] },
      { title: 'Account', nodes: [{ label: 'Deal activated' }, { label: 'Refund handled' }] },
    ],
  },
  approach: [
    'The licensing integration is built on the AppSumo licensing API. It replaced manual deal activation and refund handling with automated workflows.',
    'The LLM-powered features use tool calling and structured outputs. Structure matters most in a chain like script, video and export, where each step has to be able to use the one before it.',
  ],
  decisions: [
    {
      title: 'Automate refunds along with activations',
      choice: 'Both directions of the licence lifecycle are handled by the integration.',
      tradeOff: 'Automating a refund generally needs more care than automating an activation. Leaving it manual would have kept half of the work.',
    },
    {
      title: 'MCP for AI assistants',
      choice: 'Product capabilities are exposed through a standard protocol.',
      tradeOff: 'It is one more public interface to maintain, and it works with any assistant that supports the protocol.',
    },
    {
      title: 'Structured model output',
      choice: 'LLM-powered features use structured outputs.',
      tradeOff: 'Structure gives a model less freedom. It also makes the result easier for later steps to use.',
    },
  ],
  safeguards: [
    { title: 'Licensing', body: 'Activations and refunds run through the AppSumo licensing API instead of manual steps.' },
    { title: 'Structured output', body: 'A predictable structure makes generated content easier to check.' },
    { title: 'End-to-end validation', body: 'LLM features were tested through the complete workflow.' },
  ],
  results: [
    'AppSumo deal activation and refunds automated, replacing a manual process.',
    'An MCP server that lets AI assistants use Storytime.',
    'LLM-powered features shipped in a production SaaS product.',
  ],
  stack: ['TypeScript', 'Next.js', 'React', 'MCP', 'LLM tool calling', 'AppSumo licensing API'],
}
