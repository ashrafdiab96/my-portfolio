# Ashraf Diab: portfolio and technical writing

Personal site of Ashraf Diab, Senior Full Stack Engineer & Applied AI Engineer:
case studies, career history and technical articles.

Live at [ashrafdiab.com](https://ashrafdiab.com).

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, pnpm, Vercel. Every page
is static. There is no database, CMS or backend.

## Run it

```bash
pnpm install
pnpm dev
```

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Local site, with draft articles visible |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Route types and TypeScript |
| `pnpm build` | Production build. Also validates every article |
| `pnpm test` | Checks the content and the built site. Run `pnpm build` first |
| `pnpm start` | Serve the build |

## Tests

`tests/` uses Node's own test runner, so there is nothing extra to install.

- `content.test.ts`: approved roles and dates, production and learning skills kept
  apart, article validation, links between articles, the calendar.
- `site.test.ts`: metadata, canonical links, internal links, headings, 404 pages,
  drafts, sitemap.
- `drafts.test.ts`: builds throwaway copies of the site with a draft, a released and a
  scheduled article inside: as production, as a preview, and past midnight. Checks where
  each one appears.
- `browser.test.ts`: mobile menu and sideways scrolling, in an installed Chrome.
  Skipped when Chrome is missing, except in CI.

GitHub Actions runs lint, types, build and tests on every pull request and on
`main` (`.github/workflows/ci.yml`).

## Where things are

| Path | Contents |
| --- | --- |
| `content/profile.ts` | Name, title, email, links, CV, homepage results and capabilities |
| `content/experience.ts` | Employers, roles, dates, education |
| `content/skills.ts` | Skills used in production, and skills being learned |
| `content/projects.ts` | Case study order and the other projects |
| `content/case-studies/` | One file per case study |
| `content/articles/` | One Markdown file per article |
| `app/` | Routes. Pages read from `content/` and hold no facts of their own |
| `components/`, `lib/` | Shared UI, article pipeline, metadata |

## Common changes

### Edit a role, skill, link or date

Change the matching file in `content/`. Every page that shows it updates.

Roles and dates are also listed in `tests/content.test.ts`, so a change there is
always deliberate. Update the CV at the same time.

### Replace the CV

1. Overwrite `public/ashraf-diab-cv.pdf`, keeping the name because the URL is
   already shared.
2. Keep a clickable link to `https://ashrafdiab.com/` in the PDF, and none to
   `vercel.app`. `tests/site.test.ts` fails otherwise.
3. If the month changed, update `cv.edition` in `content/profile.ts`.
4. Run `pnpm build` and `pnpm test`, then commit and push.

There is no cache to clear. The PDF is served with `max-age=0, must-revalidate`,
and each deployment replaces it.

### Add a case study

1. Add its slug to `CaseStudySlug` in `content/types.ts`.
2. Copy a file in `content/case-studies/`. TypeScript lists any missing section.
3. Draw its visual in `components/project-visual.tsx`. Keep it conceptual.
4. Add it to `caseStudies` in `content/projects.ts`. The page, sitemap entry and
   social image are created from that.

Each decision needs the choice, the alternative and the trade-off. Use
`availability` when parts of a product are at different stages.

### Write an article

Create `content/articles/my-article-slug.md`. The file name becomes the URL.

```markdown
---
title: Title of the article
summary: One or two sentences for listings and search results.
category: AI Engineering
tags: MCP, Security
editorial: 2027-01-10
published: 2027-01-12
status: draft
---

Opening paragraph.

## First section
```

- `category` is one of the values in `lib/article-metadata.ts`.
- `editorial` is the article's place in the timeline, and orders the lists. The site shows it
  as "Editorial date". It cannot be later than `published`, the day the article really goes
  public, which search metadata uses.
- `updated: YYYY-MM-DD` is optional.
- Use `##` and `###` headings. Each needs a unique name, because it becomes a link.
- Raw HTML is ignored.
- Images and PDFs of an article go in `content/articles/my-article-slug/`, never in
  `public/`. An image has its size in the name:
  `![Alt text](/writing/my-article-slug/queue-1600x900.webp "Caption")`.
  They become public with the article. Everything in `public/` is served at once.
- Diagrams use a `flow` block. The first line is the caption, and `!` marks a
  checkpoint:

  ````markdown
  ```flow
  How a request is handled.
  Client: AI assistant
  Check: !Token verified | !Input validated
  Action: Product service
  ```
  ````

Mistakes in the metadata, headings, links between articles, images or diagrams fail
the build with the file name and the reason.

**To publish**, set `status` to `published`. `published` is the publication date, and
may be in the future:

| `status` | `published` | On the live site |
| --- | --- | --- |
| `draft` | Any date | No |
| `published` | In the future | No, until a build on or after that date |
| `published` | Today or earlier, in Africa/Cairo | Yes |

The site is static, so **a date arriving changes nothing until the next build**. The
steps are in [docs/editorial-standards.md](docs/editorial-standards.md#releasing-an-article),
and the timeline in [docs/editorial-calendar.md](docs/editorial-calendar.md). Every page of
one build uses the same publication time.

Drafts and scheduled articles are left out of production builds: no page, listing,
related article, sitemap entry, image or attachment. To show them in a preview build, set
`SHOW_DRAFTS=true` for the Preview environment only. Vercel production deployments
ignore it, and unpublished pages are labelled and `noindex`.

**This repository is public**, so anyone can read an unpublished article once it is
pushed, on any branch, even if a later commit deletes it. Keep text and files that still
need approval, or are waiting for their date, out of pushes. Turn on the push guard once per
clone with `git config core.hooksPath .githooks`. It prevents mistakes, and is not a
security boundary: see [its limits](docs/editorial-standards.md#keeping-drafts-private).

## Before publishing anything about an employer

- Describe your own contribution, and say when the work was a team's.
- Leave out customer data, credentials, internal addresses, private repositories
  and unpublished numbers.
- Use conceptual diagrams, not real infrastructure.
- Use screenshots only with permission.

## Deployment

Vercel builds each branch as a preview and `main` as production. No environment
variables are required.

The official address is `https://ashrafdiab.com`. It is set once, as `siteUrl` in
`content/profile.ts`: canonical links, the sitemap, structured data, share links and
social images use it. If it ever changes, also update the CV and the address pinned
in `tests/site.test.ts`. `www` is redirected in the Vercel project's domain
settings, not in this repository.

To roll back, promote the previous deployment in Vercel, or revert the merge.
