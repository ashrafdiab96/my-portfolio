# Portfolio V2: implementation tracker

Baseline measurements and defects are in [portfolio-v2-baseline.md](portfolio-v2-baseline.md).
Screenshots are in [screenshots/](screenshots/).

`Portfolio_V2_Implementation_Task_Specifications.md` was not available. Tasks were
checked against the implementation brief, the final review brief and the release
brief, all dated 27 December 2026.

Statuses: Completed, Partially completed, Blocked, Not verified, Not applicable.

| Task | Requirement | Status | Commits | Evidence | Open item |
| --- | --- | --- | --- | --- | --- |
| PV2-001 | Baseline and conventions | Completed | `2da4f67` | Baseline document | None |
| PV2-002 | Types, lint, dependencies | Completed | `2da4f67` | Lint and types pass, 0 audit findings | None |
| PV2-003 | Motion and rendering | Completed | `ce7d11b` | No animation running with reduced motion, readable without JavaScript | None |
| PV2-004 | Single typed content source | Completed | `31c16c6`, `fe3ad7a` | `content/`, headline test | None |
| PV2-005 | Site shell and navigation | Completed | `0e5c029` | Menu tests, Chrome, Firefox and WebKit | None |
| PV2-006 | Homepage | Completed | `66c83fa`, `83265df` | `home.webp`, `before-after-home.webp` | None |
| PV2-007 | Work index | Completed | `771ecbf`, `c543679` | `work.webp` | None |
| PV2-008 | Case study template | Completed | `771ecbf`, `c543679` | Section links, 404 for unknown slugs | None |
| PV2-009 | Four case studies | Partially completed | `31c16c6`, `c543679` | Checked against the CV and the brief | Owner to confirm the final wording |
| PV2-010 | Project media | Partially completed | `c543679` | One conceptual drawing per project | No approved product screenshots exist |
| PV2-011 | Career timeline | Completed | `9fb3c51`, `fe3ad7a`, `83265df` | Test pins every role and date | None |
| PV2-012 | Skills, education, CV | Completed | `9fb3c51`, `fe3ad7a`, `0537d11` | Test keeps learning apart from production. CV titles, dates and website match | None |
| PV2-013 | Content pipeline | Completed | `fd65ddf`, `1a6c896`, `163065f` | Invalid input tests. Draft exclusion tested on real builds in every run | None |
| PV2-014 | Writing index | Completed | `fd65ddf` | Search, filter and empty state in two browsers | None |
| PV2-015 | Article experience | Completed | `e08dec9`, `1a6c896` | Every contents link matches a heading, by test | None |
| PV2-016 | Three articles | Completed | `ee19b0e`, `1a6c896`, `67e1ed9` | Code type-checked and run. Owner approved publication | Public once this is merged |
| PV2-017 | Contact | Completed | `11d4120`, `596d77f` | Copy success and failure in two browsers | Scheduling link: not applicable, none supplied |
| PV2-018 | SEO | Completed | `6b097e7`, `fb35ca8`, `0537d11` | Tests for metadata, sitemap, preview images, structured data and the official domain | `www` redirect type, below |
| PV2-019 | Accessibility | Partially completed | Throughout | 0 axe violations, keyboard checks | No screen reader test |
| PV2-020 | Performance | Completed | Throughout | Measured below | Lab figures only |
| PV2-021 | Regression and release review | Completed | `fb35ca8` | 28 tests, CI, results below | None |

## Decisions

- **Static content in Git.** No CMS, database or API.
- **Roles are split at each promotion.** Work is listed under a role only when its
  date is known. Everything else sits at employer level.
- **Four ad platforms.** YouTube is part of Google Ads, and Facebook and Instagram
  are part of Meta Ads.
- **Project visuals are drawings in code.** They show ideas, not real screens.
- **Entrances use CSS scroll timelines.** Browsers without support show the
  content in place, with no script to download.
- **Diagrams are HTML lists.** They read in order with a screen reader and stack
  on phones.
- **Markdown, not MDX.** Articles cannot run code, and raw HTML is ignored.
- **The address is set once.** `siteUrl` in `content/profile.ts` feeds every
  absolute link. A test pins its value.
- **Draft tests build real copies of the site.** This needs no test switch in
  production code, and the draft never exists in `content/`.
- **Tests use Node's runner and a small Chrome client.** No test dependency added.
- **Three packages added for articles:** `react-markdown`, `remark-gfm`, `shiki`.
  All run at build time. Highlighted code is rendered as text, never as HTML.
- **ESLint 9, not 10.** Plugins in `eslint-config-next` do not support 10 yet.
- **Removed:** the hover preview (its images never existed), the counting
  animation, magnetic links, and the hidden native cursor.
- **Instagram and Facebook links removed** from the professional contact options.

## Verification

Local production builds on Windows. These are lab results, not field data.

| Check | Result |
| --- | --- |
| Frozen install, lint, types, build, 28 tests | Pass |
| Draft tests with the filter broken on purpose, 4 ways | Fail each time, as they should, and clean up |
| Approval article: code extracted from the page, strict types, 22 tests on PostgreSQL 18 over parallel connections with a simulated ad platform | Pass. In 900 timed races between edit, publish and worker, no unapproved version was sent |
| CV before and after the address change | One text run and one link differ. Page 2 is pixel-identical |
| `pnpm audit` | 0 known vulnerabilities |
| axe, WCAG 2.0–2.2 A and AA plus best practices, 13 pages at desktop and mobile widths | 0 violations |
| Sideways scrolling at 320, 360, 390, 768, 1024, 1440 and 1920 px, Chrome | None |
| Firefox 153 and WebKit 26.5: 12 pages at 5 widths, menu, search, filters, contents links, CV download, copy feedback | Pass |
| Lighthouse mobile, 3 runs each on home, Minvo, MCP article and About | Performance 100, LCP 0.76–0.91 s, CLS 0, blocking time 13–59 ms |
| Lighthouse on home, Ads Manager, Writing and Contact | Accessibility 100, SEO 100, best practices 96 |

Best practices is 96 locally, as at baseline, because the Vercel Analytics script
exists only on Vercel. Lighthouse scored 87–99 while other work ran on the same
machine; the figures above were taken with nothing else running, next to the
previous version, which also scored 100.

Not verified: Safari itself (WebKit is its engine, not the same browser), real
phones, a screen reader, and field Core Web Vitals. Automated checks do not prove
full WCAG conformance.

The accessibility, sideways scrolling at 7 widths, Firefox, WebKit and Lighthouse
rows were measured before the release brief, which changed no layout or styles.

## Domain

Checked with real requests on 27 December 2026. Until the merge, the domain serves
the previous portfolio.

| Request | Result |
| --- | --- |
| `https://ashrafdiab.com` | 200 from Vercel, valid certificate, HSTS |
| `http://ashrafdiab.com` | 308 to HTTPS |
| `https://www.ashrafdiab.com`, with a path and query | Redirects to the same address without `www`, but with 307 (temporary) |

## Waiting on the owner

Before or soon after release:

- In Vercel, open the project that holds `ashrafdiab.com`, then Settings, Domains,
  `www.ashrafdiab.com`, Edit, and change the redirect from 307 to 308.
- Confirm the Ads Manager budget safeguards, publishing and attribution. They are on
  the site and not in the CV.
- Confirm the employer accepts public mention of the penetration test (tool and
  number of findings) and of Hive as an internal platform.

Also open:

1. Confirmation of personal contributions to social publishing in Minvo, and to
   script generation, export and social integrations in Storytime. The product
   behaviour described for Minvo matches its public connector. The CV supports
   the AppSumo work.
2. Approved product screenshots or a portrait, if wanted.
3. A scheduling link, if wanted.
4. LinkedIn, so its headline and roles match this site and the CV.
