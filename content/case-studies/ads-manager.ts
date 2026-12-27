import type { CaseStudy } from '../types'

export const adsManager: CaseStudy = {
  slug: 'ads-manager',
  name: 'AI-Powered Ads Manager',
  kind: 'Advertising automation in Hive',
  summary:
    'One workspace to generate ad creative with AI, approve it, publish campaigns to four ad platforms and track the results.',
  role: 'Developed and shipped it, from creative generation to platform integrations',
  period: '2026',
  scope:
    'I developed and shipped the Ads Manager within the Hive platform. This page describes what the software does. It makes no claims about campaign performance or ad spend.',
  highlights: [
    { figure: '4', label: 'ad platforms: Google Ads, Meta Ads, TikTok Ads and LinkedIn Ads' },
    { figure: 'Nov 2026', label: 'shipped to production' },
    { figure: '2', label: 'checks built in ahead of video generation, behind a feature flag: automated rules, then a person' },
  ],
  overview: [
    'The Ads Manager takes an advertising campaign from first idea to performance report without leaving Hive. AI generates the ideas, hooks, ad copy, scripts, narration and video. People decide what goes further.',
    'Campaigns are then created, published and measured across four platforms from the same interface.',
  ],
  problem: [
    'Running ads on several platforms means building the same campaign several times, in dashboards that each have their own names for audiences, bids and conversions.',
    'Generative AI makes creative cheaper to produce. It also makes it easy to publish something wrong, off-brand or over budget, and to do it quickly.',
  ],
  responsibilities: [
    'Built the generation workflow: campaign ideas, hooks and copy, scripts, narration and audio, then video.',
    'Built validation rules and human approval ahead of video generation.',
    'Integrated the four ad platforms, covering campaign creation, audience targeting, bid strategies and publishing.',
    'Implemented budget safeguards.',
    'Implemented conversion tracking, attribution, analytics and reporting.',
    'Brought campaigns from every platform into one management interface.',
  ],
  challenges: [
    {
      title: 'Creative that depends on earlier creative',
      body: 'A video depends on narration, which depends on a script, which depends on a hook. An error found at the end means redoing everything after it.',
    },
    {
      title: 'Mistakes cost real money',
      body: 'A retried request or a misplaced decimal is a nuisance in most products. In advertising it is spend.',
    },
    {
      title: 'Results that do not add up the same way',
      body: 'Each platform attributes conversions by its own rules, so two platforms can both claim the same sale. A combined report has to keep the source of each number visible.',
    },
  ],
  flow: {
    caption: 'From first idea to reporting. Validation and approval come before video generation.',
    stages: [
      { title: 'Generate', nodes: [{ label: 'Ideas, hooks and copy' }, { label: 'Script' }, { label: 'Narration' }] },
      { title: 'Check', nodes: [{ label: 'Validation rules', gate: true }, { label: 'Human approval', gate: true }] },
      { title: 'Produce', nodes: [{ label: 'AI video' }] },
      { title: 'Set up', nodes: [{ label: 'Audience' }, { label: 'Bid strategy' }, { label: 'Budget safeguards', gate: true }] },
      { title: 'Publish', nodes: [{ label: 'Google Ads' }, { label: 'Meta Ads' }, { label: 'TikTok Ads' }, { label: 'LinkedIn Ads' }] },
      { title: 'Measure', nodes: [{ label: 'Conversions' }, { label: 'Attribution' }, { label: 'Reporting' }] },
    ],
  },
  approach: [
    'Generation runs in stages, and each stage produces something a person can read or listen to. Hooks, scripts, narration and audio are reviewed before the workflow reaches video, usually the slowest and most expensive step.',
    'After that, a campaign is mostly a configuration problem: who sees it, how it bids, what it may spend and what counts as a result.',
  ],
  deepDive: {
    title: 'Four platforms, one campaign',
    body: [
      'An ad platform and the place an ad appears are different things. Google Ads reaches YouTube, and Meta Ads reaches both Facebook and Instagram. Treating YouTube or Instagram as separate platforms gives the wrong model from the start.',
      'The platforms look alike until you integrate them. These differences come from their public APIs, and a shared interface has to absorb all of them.',
    ],
    points: [
      {
        title: 'Structure',
        body: 'Google and TikTok nest ads in ad groups, and Meta in ad sets. LinkedIn’s API puts campaigns inside campaign groups. The same word means a different level.',
      },
      {
        title: 'Money',
        body: 'Google expresses amounts in millionths of a currency unit, and Meta in the smallest unit, such as cents. The same number sent to both is a budget error.',
      },
      {
        title: 'Creative',
        body: 'Google Ads expects a video to be hosted on YouTube before an ad can use it. Other platforms take an upload and process it before it can run.',
      },
      {
        title: 'Review',
        body: 'Creating an ad does not mean it is running. Each platform reviews ads on its own schedule, so “published” has to be a state that is tracked.',
      },
    ],
  },
  decisions: [
    {
      title: 'Approve early, generate late',
      choice: 'Review happens on text and audio, before video exists.',
      alternative: 'Generate the finished video and review that.',
      tradeOff: 'Reviewers judge a video they have not seen yet. Rejecting a script is far cheaper than rejecting a finished render.',
    },
    {
      title: 'One interface for four platforms',
      choice: 'Campaigns for every platform are created and managed in one place.',
      alternative: 'A separate screen for each platform that mirrors its own dashboard.',
      tradeOff: 'Hide too many differences and people lose settings they need. Hide too few and nothing gets simpler.',
    },
    {
      title: 'Release behind a feature flag',
      choice: 'The validation and approval workflow was deployed behind a feature flag. Creative generation itself is in production.',
      alternative: 'Release it to everyone at once.',
      tradeOff: 'A flag means supporting two states for a while. It also limits exposure while the workflow is new.',
    },
  ],
  safeguards: [
    { title: 'Budget safeguards', body: 'Safeguards on budget sit between configuring a campaign and publishing it.' },
    { title: 'Validation rules', body: 'Rules check generated content before a person spends time on it, and before video generation.' },
    { title: 'Controlled rollout', body: 'A feature flag separates deploying the validation and approval workflow from making it available.' },
  ],
  availability: [
    { status: 'In production', detail: 'Campaign creation, AI creative generation and unified campaign management, shipped in November 2026.' },
    { status: 'Implemented', detail: 'Publishing, targeting, bidding, budget safeguards, conversion tracking, attribution and reporting. This page does not claim that each one has been fully validated in live campaigns.' },
    { status: 'Deployed behind a feature flag', detail: 'Validation and human approval of hooks, scripts, narration and audio before video generation.' },
    { status: 'Subject to each platform', detail: 'Ad review, API access levels and supported formats. These are decided by Google, Meta, TikTok and LinkedIn, and they change.' },
  ],
  results: [
    'Shipped to production in November 2026.',
    'Campaign creation, creative generation and campaign management work from a single interface.',
    'Four ad platforms integrated: Google Ads (including YouTube), Meta Ads (Facebook and Instagram), TikTok Ads and LinkedIn Ads.',
  ],
  stack: ['TypeScript', 'LLM integration', 'AI video and audio generation', 'Google Ads', 'Meta Ads', 'TikTok Ads', 'LinkedIn Ads', 'Conversion tracking'],
}
