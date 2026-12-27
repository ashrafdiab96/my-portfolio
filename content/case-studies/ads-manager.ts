import type { CaseStudy } from '../types'

export const adsManager: CaseStudy = {
  slug: 'ads-manager',
  name: 'AI-Powered Ads Manager',
  kind: 'Advertising automation in Hive',
  summary:
    'One workspace to generate ad creative with AI, approve it, publish campaigns to five ad platforms and track the results.',
  role: 'Senior Full Stack Engineer & Applied AI Engineer',
  period: '2026',
  scope:
    'I developed and shipped the Ads Manager within the Hive platform. It shipped to production behind a feature flag in November 2026. This page describes what the software does; it makes no claims about campaign performance or ad spend.',
  overview: [
    'The Ads Manager takes an advertising campaign from first idea to performance report without leaving Hive. AI generates the ideas, hooks, scripts, narration and video. People decide what goes further.',
    'It connects to Google Ads, YouTube Ads, Meta Ads, TikTok Ads and LinkedIn Ads, and presents their campaigns through one interface.',
  ],
  problem: [
    'Running ads across several networks means repeating the same campaign in several dashboards, each with its own names for audiences, bids and conversions.',
    'Generative AI makes creative cheaper to produce. It also makes it easy to publish something wrong, off-brand or over budget at speed.',
  ],
  responsibilities: [
    'Implemented campaign creation and unified campaign management.',
    'Built the generation workflow for ideas, hooks, scripts, narration and video.',
    'Built approval and validation steps ahead of video generation.',
    'Integrated the ad platforms, covering audience targeting, bidding and publishing.',
    'Implemented budget safeguards, conversion tracking, attribution and performance reporting.',
  ],
  challenges: [
    {
      title: 'Five platforms, five models of a campaign',
      body: 'The networks disagree on structure, objectives, bidding and targeting. A shared interface has to hide the differences that do not matter and keep the ones that do.',
    },
    {
      title: 'Creative that depends on earlier creative',
      body: 'A video depends on narration, which depends on a script, which depends on a hook. An error found at the end means redoing everything after it.',
    },
    {
      title: 'Mistakes cost real money',
      body: 'A retried request or a misplaced decimal is a nuisance in most products. In advertising it is spend.',
    },
  ],
  flow: {
    caption: 'From first idea to reporting. Validation and approval come before video generation.',
    stages: [
      { title: 'Generate', nodes: [{ label: 'Ideas and hooks' }, { label: 'Script' }, { label: 'Narration' }] },
      { title: 'Check', nodes: [{ label: 'Validation rules', gate: true }, { label: 'Human approval', gate: true }] },
      { title: 'Produce', nodes: [{ label: 'Video' }] },
      { title: 'Publish', nodes: [{ label: 'Google and YouTube' }, { label: 'Meta' }, { label: 'TikTok' }, { label: 'LinkedIn' }] },
      { title: 'Measure', nodes: [{ label: 'Conversions' }, { label: 'Performance' }] },
    ],
  },
  approach: [
    'Generation runs in stages, and each stage produces something a person can read or listen to. Hooks, scripts, narration and audio are reviewed before the workflow reaches video, which is usually the slowest and most expensive step.',
    'Validation rules and safeguards also apply before video generation. The rest of the campaign is handled in the same interface: audience targeting, bidding, publishing, conversion tracking and reporting.',
  ],
  decisions: [
    {
      title: 'Approve early, generate late',
      choice: 'Review happens on text and audio, before video exists.',
      tradeOff: 'Reviewers judge a video they have not seen yet. Rejecting a script is far cheaper than rejecting a finished render.',
    },
    {
      title: 'One interface for five platforms',
      choice: 'Campaigns for every platform are created and managed in one place.',
      tradeOff: 'Unifying ad platforms means deciding which differences to hide. Hide too many and people lose settings they need; hide too few and nothing gets simpler.',
    },
    {
      title: 'Release behind a feature flag',
      choice: 'The Ads Manager was released to production behind a feature flag.',
      tradeOff: 'A flag means supporting two states for a while. It also makes it easier to limit exposure while a feature that can spend money is new.',
    },
  ],
  safeguards: [
    { title: 'Budget safeguards', body: 'Campaign management includes safeguards on budget.' },
    { title: 'Validation rules', body: 'Rules check generated content, alongside human approval, before video generation.' },
    { title: 'Controlled rollout', body: 'The release was made behind a feature flag.' },
  ],
  results: [
    'Shipped to production in November 2026.',
    'Campaign creation, creative generation and campaign management work from a single interface.',
    'Five ad platforms supported: Google, YouTube, Meta, TikTok and LinkedIn.',
  ],
  stack: ['TypeScript', 'LLM integration', 'AI video and audio generation', 'Google Ads', 'Meta Ads', 'TikTok Ads', 'LinkedIn Ads'],
}
