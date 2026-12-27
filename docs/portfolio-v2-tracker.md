# Portfolio V2: implementation tracker

Baseline measurements and defects are in [portfolio-v2-baseline.md](portfolio-v2-baseline.md).

`Portfolio_V2_Implementation_Task_Specifications.md` was not available during
implementation. Tasks were built and checked against the approved implementation
instructions, which name all 21 and their requirements.

| Task | Status | Commit | What was done |
| --- | --- | --- | --- |
| PV2-001 Baseline and conventions | Done | `2da4f67` | Baseline recorded |
| PV2-002 Types, lint, dependencies | Done | `2da4f67` | Type validation on in builds, ESLint working, audit 111 to 0 |
| PV2-003 Motion and rendering | Done | `ce7d11b` | CSS-only entrances, no endless loops, readable without JavaScript |
| PV2-004 Content model | Done | `31c16c6` | Typed `content/` as the single source |
| PV2-005 Site shell | Done | `0e5c029` | Header, mobile menu, footer, skip link, page primitives |
| PV2-006 Homepage | Done | `66c83fa` | New positioning and page structure |
| PV2-007 Work index | Done | `771ecbf` | `/work`, all earlier projects kept |
| PV2-008 Case study template | Done | `771ecbf` | `/work/[slug]`, static, 404 for unknown slugs |
| PV2-009 Four case studies | Done, owner to confirm | `31c16c6`, `771ecbf` | Hive, Ads Manager, Minvo, Storytime |
| PV2-010 Project media | Partly blocked | `771ecbf` | Conceptual diagrams. No approved screenshots exist |
| PV2-011 Career timeline | Done | `9fb3c51` | Roles grouped by company |
| PV2-012 Skills, education, CV | Done, owner to confirm | `9fb3c51` | December 2026 CV supplied by the owner. It lists one title per employer; the site lists the title changes |
| PV2-013 Content pipeline | Done | `fd65ddf` | Validated Markdown, drafts excluded |
| PV2-014 Blog index | Done | `fd65ddf` | Search, categories, empty state |
| PV2-015 Article experience | Done | `e08dec9` | Contents, anchors, highlighting, copy, sharing, related |
| PV2-016 Initial articles | Blocked on review | `ee19b0e` | Three drafts written, none published |
| PV2-017 Contact | Done | `11d4120` | Email, copy feedback, profiles. No scheduling link supplied |
| PV2-018 SEO | Done | `6b097e7` | Metadata, canonicals, sitemap, robots, social images, structured data |
| PV2-019 Accessibility | Done | Throughout | axe and keyboard checks, five widths |
| PV2-020 Performance | Done | Throughout | Measured below |
| PV2-021 Regression and release review | Done | Final commit | Results below |

## Decisions

- **Static content in Git.** No CMS, database or API.
- **Entrances use CSS scroll timelines.** Browsers without support show the
  content in place, with no script to download.
- **Diagrams are HTML lists.** They read in order with a screen reader and stack
  on phones. The same data draws the project thumbnails.
- **Markdown, not MDX.** Articles cannot run code, and raw HTML is ignored.
- **Three packages added for articles:** `react-markdown`, `remark-gfm`, `shiki`.
  All run at build time. Highlighted code is rendered as text, never as HTML.
- **ESLint 9, not 10.** Plugins in `eslint-config-next` do not support 10 yet.
- **Removed:** the hover preview (its images never existed), the counting
  animation, magnetic links, and the hidden native cursor.
- **Instagram and Facebook links removed** from the professional contact options.

## Verification

Local production builds on Windows with Chrome. These are lab results, not field data.

| Check | Result |
| --- | --- |
| Lint, type check, production build | Pass |
| Frozen install with pnpm 12 and pnpm 10 | Pass |
| `pnpm audit` | 0 known vulnerabilities |
| axe, WCAG 2.2 AA and best practices, 13 pages at 1280 and 390 px | 0 violations |
| Overflow and page errors, 9 pages at 360, 390, 768, 1024 and 1440 px | None |
| Lighthouse mobile, 7 pages | Performance 100, accessibility 100, LCP 0.76–0.91 s, CLS 0 |
| Journeys, keyboard, no JavaScript, reduced motion, invalid slugs, copy failure | Pass |
| Draft exclusion in a production build | Pass |

Not verified: Firefox, Safari, real phones, a screen reader, and field Core Web
Vitals. Lighthouse best practices is 96 locally, as at baseline, because the
Vercel Analytics script exists only on Vercel.

## Waiting on the owner

1. Technical and confidentiality review of the three articles.
2. Confirmation of the case study wording.
3. Whether the CV should list the title changes the site shows for Minvo and Link TSP.
4. Approved product screenshots, if wanted.
5. A scheduling link, if wanted.
