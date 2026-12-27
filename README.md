# Ashraf Diab: portfolio and technical writing

Personal site of Ashraf Diab, Senior Full Stack Engineer & Applied AI Engineer:
case studies, career history and technical articles.

Live at [my-portfolio-g4xk.vercel.app](https://my-portfolio-g4xk.vercel.app).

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
| `pnpm start` | Serve the build |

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

### Replace the CV

Overwrite `public/ashraf-diab-cv.pdf`, keeping the name because the URL is
already shared. Then update `cv.edition` in `content/profile.ts`.

### Add a case study

1. Copy a file in `content/case-studies/`. TypeScript lists any missing section.
2. Add it to `caseStudies` in `content/projects.ts`. The page, sitemap entry and
   social image are created from that.

### Write an article

Create `content/articles/my-article-slug.md`. The file name becomes the URL.

```markdown
---
title: Title of the article
summary: One or two sentences for listings and search results.
category: AI Engineering
tags: MCP, Security
published: 2026-12-27
status: draft
---

Opening paragraph.

## First section
```

- `category` is one of the values in `lib/articles.ts`.
- `updated: YYYY-MM-DD` is optional.
- Use `##` and `###` headings. Each needs a unique name, because it becomes a link.
- Raw HTML is ignored.
- Images go in `public/`, with their size in the name:
  `![Alt text](/images/queue-1600x900.webp "Caption")`.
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

Mistakes in the metadata, headings, images or diagrams fail the build with the
file name and the reason.

**To publish**, set `published` to today and `status` to `published`.

Drafts are left out of production builds: no page, listing or sitemap entry. To
show them in a preview build, set `SHOW_DRAFTS=true` for the Preview environment
only. Vercel production deployments ignore it, and draft pages are `noindex`.
Draft files are still readable by anyone who can read this repository.

## Before publishing anything about an employer

- Describe your own contribution, and say when the work was a team's.
- Leave out customer data, credentials, internal addresses, private repositories
  and unpublished numbers.
- Use conceptual diagrams, not real infrastructure.
- Use screenshots only with permission.

## Deployment

Vercel builds each branch as a preview and `main` as production. No environment
variables are required. If the domain changes, update `siteUrl` in
`content/profile.ts`: canonical links, the sitemap and social images use it.

To roll back, promote the previous deployment in Vercel, or revert the merge.
