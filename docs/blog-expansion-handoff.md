# Handoff: writing the rest of the series

> **Finished.** All twelve articles are written. This file stays as a record of how the work was
> divided. The dates and release steps in force are in the [calendar](editorial-calendar.md) and
> the [standards](editorial-standards.md). The numbers 01 to 12 below count the series only. The
> calendar counts all fifteen articles, so 01 here is 04 there.

For whoever writes a group of articles in **Engineering for Cost-Efficient SaaS**, person or
agent. Read this, [editorial-standards.md](editorial-standards.md) and
[editorial-calendar.md](editorial-calendar.md). You need nothing else to start.

## What is finished

Use these as they are. If one blocks you, say so and stop. Do not change it in your branch.

| Part | Where |
| --- | --- |
| Metadata fields and visibility rules | `lib/article-metadata.ts`, `lib/articles.ts`, described in the [README](../README.md#write-an-article) |
| Headings, links and Markdown settings | `lib/headings.ts`, `lib/article-links.ts` |
| Images and attachments, and when they are public | `lib/article-assets.ts`, described in the [standards](editorial-standards.md#images-and-other-files) |
| Push guard | `.githooks/pre-push`, `scripts/check-push.ts` |
| Rendering: tables, code, diagrams, images | `components/article-body.tsx` |
| Titles, slugs and dates | [Calendar](editorial-calendar.md). Reserved, not yours to rename |
| Voice, figures, confidentiality, release steps | [Standards](editorial-standards.md) |

An article is one Markdown file, with a folder of the same name if it has images. No phase needs a new component, dependency, page or test.

Conventions the published articles follow: a direct opening without a heading, `##` and
`###` sections, tables for comparisons, a `flow` block for diagrams, a short section on what
was tested, and a `## References` list. Do not quote values in the metadata block.

## Scope

Each subject has one home. Give a subject that belongs to another article a sentence at most.

| ID | Covers | Leaves to others |
| --- | --- | --- |
| 01 | Finding cost drivers, the whole modernization in outline, total cost of ownership, order of work | Depth on any single system |
| 02 | Shared packages, contracts, module boundaries, configuration, independent builds | How to migrate (published article), authentication (05), pipelines (10) |
| 03 | Cluster or servers, Docker Compose, proxy, blue-green deployment, backups, availability | Job runners (04), render capacity (06), pipelines (10) |
| 04 | Job queue, claims, retries, memory limits, schedules, moving off a managed service | Render workers (06), AI budgets (12) |
| 05 | Sessions, account linking, running two providers at once, security duties | Package design (02) |
| 06 | Render workers, concurrency, peak capacity, interruptible machines | General job queue (04), file retention (11) |
| 07 | Query shape, payload size, request count, measuring a page | Tracing cost (08) |
| 08 | Event volume, sampling, what is never sampled, self-hosted tracing | AI spending limits (12) |
| 09 | When to build, what it costs to own, an internal support platform as the example | Total cost of the infrastructure (01) |
| 10 | Affected builds, caches, runners, safe deployment order | Proxy and traffic switch (03) |
| 11 | Retention rules, safe deletion, orphaned files, proof that cleanup works | Render output (06) |
| 12 | Budgets, limits, fallbacks and retries for AI work, tying the series together | Approval by people (published article), sampling (08) |

Phase 2 is 04–06, phase 3 is 07–09 and phase 4 is 10–12.

The three published articles already cover migrating Python services, approval steps for AI
agents, and MCP servers. Link to them instead of explaining again.

## Set up

One worktree and one local branch per phase, so that phases can run at the same time:

```bash
git config core.hooksPath .githooks
git worktree add ../portfolio-phase-2 -b private/phase-2 feat/technical-blog-expansion
cd ../portfolio-phase-2 && pnpm install
```

Once the foundation is merged, start from `origin/main` instead. A worktree has its own
`node_modules` and `.next`, and the tests choose free ports, so builds do not collide.

- Never push a `private/` branch. This repository is public. The guard helps, but
  [it has limits](editorial-standards.md#keeping-drafts-private). A separate clone needs the
  `git config` line above too.
- Never switch branches, reset or edit in another phase's worktree, or in the main checkout.
- Commit one article per commit.
- Keep `status: draft`. Only the owner's release step changes it.

## Files you may change

| Yours | Not yours |
| --- | --- |
| `content/articles/<your slugs>.md` | Everything else in the repository |
| `content/articles/<your slug>/`, only if a `flow` diagram is not enough | `public/`, where every file is served at once |

In particular, leave `lib/`, `components/`, `app/`, `tests/`, `docs/`, `README.md`,
`package.json`, the lockfile, published articles and other phases' articles alone. Report a
status change or a needed fix to the owner. One person updates the calendar.

## Private research

Notes and evidence go in `.claude/private/blog-research/phase-N.md` in the **main checkout**
(the first line of `git worktree list`). Git ignores that folder. Do not keep the only copy in
your worktree, because removing a worktree deletes its ignored files. Record who did the
work, what each claim rests on, which figures were left out, and what needs approval.

## Links to articles that are not out yet

The build rejects a link to a missing article, a draft or a later date. In your worktree the
other phases' files are missing. So:

1. Link freely to the three published articles and, within the date order, to your own.
2. For any other article, write the sentence so that it works without a link.
3. List the wanted link in your private notes: source, sentence and target slug.
4. The link is added at release if the target is public by then. Otherwise it is added
   later, with an `updated` date.

If you were asked to link to an earlier phase, put those links in one separate last commit.
It builds only where both files exist.

Never rely on facts, examples or wording from another phase's draft. It may change or not be
approved.

## Check your work

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test
SHOW_DRAFTS=true pnpm build && pnpm start
```

The first line proves that your drafts stay hidden. The second shows them. Read each article
at phone and desktop width, run every example, and open every external link.

## Bringing the phases together

Each phase only adds files with reserved names, so there is nothing to merge by hand.

1. In a new local branch, `private/review`, from the finished foundation, take the files of
   each phase:

   ```bash
   git switch -c private/review feat/technical-blog-expansion
   git checkout private/phase-2 -- content/articles
   ```

   Repeat for each phase, then run the checks. This is the first time that links between
   phases are tested together.
2. Read the articles in order. Compare them with the scope table, and cut what repeats.
3. Make each correction in the branch of its phase, so that it stays the one source.
4. Release articles one at a time, as described in the
   [standards](editorial-standards.md#releasing-an-article). Never merge or push a private
   branch.

Finished means: complete text, tested examples, checked links, a confidentiality read,
private notes in the main checkout, and a report of what still needs approval.
