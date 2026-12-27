# Editorial standards

For the articles in `content/articles/`, including the series *Engineering for
Cost-Efficient SaaS*. The file format is in the [README](../README.md#write-an-article), and
the timeline in the [calendar](editorial-calendar.md).

## What an article needs

- One specific engineering problem, stated early, for a named kind of reader.
- The decision, the alternatives, and what the chosen option costs.
- At least one way the approach fails, and how to notice.
- How to test or verify it.
- Links to public, authoritative sources. Check each claim about a provider against its
  own documentation, and open every link before release.
- A structure that fits the subject. Not every article needs the same headings.

Length follows content. Cut a section before padding it.

## Voice

- "I" only for work I did myself. "We" or "the team" for shared work. If a colleague
  led it, the text says it was the team's.
- Plain, direct English. No hype, no summaries of what was just said.
- No invented stories, incidents or conversations. A general risk is described as a risk,
  not as something that happened.
- Explain why before how.

## Numbers

Every figure belongs to one class, decided before writing:

| Class | In the article |
| --- | --- |
| Verified and approved for publication | Stated, with what was measured |
| Reported, not independently verified | Left out |
| Estimated or illustrative | Allowed, and labelled as invented |
| Confidential | Left out |

Savings are never added up from separate improvements. A total needs total bills for the
same scope before and after, adjusted for usage.

## Confidentiality

Never publish:

- customer, partner or colleague names, or anything that identifies an account
- server names, addresses, ports, paths, internal domains or suppliers not already public
- credentials, or how they are stored
- which systems share a machine, how failover works, or any other map of weak points
- incidents and security findings
- private source code, even renamed. Write each example from nothing

An article about employer work needs the employer's approval of the final text. Approval
to describe a project is not approval of a new number or a new detail. Research notes stay
out of this repository.

## Code and diagrams

- Examples are written for the article, and the article says so.
- Run them, including the cases where they should refuse. Say what they were run against.
- If something was not run, say that too.
- Diagrams use the `flow` block and show ideas, never real infrastructure.

## Links between articles

The build fails, with the file name and the reason, when an article links to:

- an article that does not exist, or was removed
- a draft, unless the linking article is a draft too
- an article with a later date (an `updated` article may link to what was public by then)
- a section that does not exist

This covers `/writing/...` links, full `https://ashrafdiab.com/...` addresses, links with
`?` or `#`, reference links and bare addresses. Write internal links from the root, as
`/writing/slug`. Links to other pages of the site are checked in the built pages by
`tests/site.test.ts`. External addresses are not opened: do that by hand before release.

"Related articles" and the links to the next and previous article use only what the build
may show.

## Images and other files

Everything that belongs to one article sits beside it, and is public exactly when it is:

```text
content/articles/SLUG.md
content/articles/SLUG/queue-1600x900.webp    served as /writing/SLUG/queue-1600x900.webp
```

- Allowed: AVIF, GIF, JPG, PNG, SVG, WebP and PDF.
- Never put them in `public/`. Those files are served at once, whatever the state of the
  article. `public/` is for the site itself: icons, the CV and shared images.
- The build fails when a file is missing, is not used by its article, or has no article. It
  also fails when a file in `public/` is named after an unpublished article.
- Screenshots need the same confidentiality read as text. Look at names, addresses and tabs,
  and remove hidden data such as location, author and earlier versions.

## Before release

1. Facts, figures and contributions checked against evidence.
2. Employer approval of the final text **and every image and attachment** recorded in the
   [calendar](editorial-calendar.md), where it applies.
3. Examples run, links opened.
4. Text and files read once for confidentiality only.
5. `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm test` pass.
6. Read on a phone and on a desktop in a local build.

## Dates

Every article has two dates, and they are never mixed:

- `editorial` is its place in the [timeline](editorial-calendar.md): exactly 14 days after the
  one before it, never the same as another, and never later than `published`. Lists are
  ordered by it. The site always shows it as "Editorial date".
- `published` is the day the article really went public. Never give one an earlier date, and
  never redate one that readers have already seen. Search metadata and the sitemap use only
  this date and `updated`. It begins at midnight in Africa/Cairo. Egypt uses summer time,
  which the code handles.

Use `updated` for later changes to the text.

One build uses one publication time for every page, list, image and the sitemap. It is the
moment the build started, so a build that runs past midnight stays consistent and the
article waits for the next one. To see another moment, set it for a local build:

```bash
PUBLICATION_TIME=2027-02-06T22:00:00Z pnpm build
```

Never set `PUBLICATION_TIME` in Vercel. A fixed value would stop new articles from
appearing, and a future one would release them early.

## Keeping drafts private

This repository is public. A pushed article or image can be read on GitHub on any branch, and
in the history after it is deleted. So a draft, or an article whose date has not come, lives
with its files only on a local branch named `private/...`.

Turn on the push guard once per clone. It needs Node 24, like the project:

```bash
git config core.hooksPath .githooks
```

Before each push it reads every commit that GitHub does not have yet, on every branch and tag
in the push. It refuses:

- a `private/` branch, also under another name
- a draft, an article before its date, or one whose metadata cannot be read
- a file of such an article, or a file without an article
- a file named after an article of the calendar that is not public, wherever it is
- an exact copy of an unpublished file under another name
- all of these when a later commit deletes or renames them

If the check cannot run, it refuses too.

**It is one layer of defence, not a security boundary.** It works only where it is turned on,
and `git push --no-verify` or an upload on github.com skips it. It cannot recognise an edited
image with a new name, or text pasted into another file or a commit message. GitHub Actions
runs after a push, so it cannot undo one. If something was pushed by mistake, treat it as
published: tell the owner at once, change any exposed secret, and ask GitHub to remove the
data. Deleting the branch is not enough.

### Review a draft

In the worktree that holds the draft, run `pnpm dev` and open `/writing`. Unpublished
articles are shown with a label. To read the production output instead:

```bash
SHOW_DRAFTS=true pnpm build && pnpm start
```

To share a draft with a reviewer, send the file or a PDF. Do not push it, and do not use a
Vercel preview: that needs a push.

## Releasing an article

**Nothing is released by the date alone.** There is no automatic publishing. The site is
static, so an article needs a build on or after its date.

1. On the day of the release, finish the checklist above. Nothing is transferred before
   the review and the approval are done.
2. Start a clean branch, and take only the article and its files. Do not merge or cherry-pick
   from the private branch, because its history holds other drafts:

   ```bash
   git fetch origin
   git switch -c release/SLUG origin/main
   git checkout private/series-final -- content/articles/SLUG.md
   git checkout private/series-final -- content/articles/SLUG    # only if it has files
   ```

3. Set `status: published` **before the first commit**. A commit that holds the draft is
   refused. Check both dates. Update the article's row in the calendar. Add any
   [postponed links](blog-expansion-handoff.md#links-to-articles-that-are-not-out-yet).
4. Run the checks. The build validates metadata, links and files:

   ```bash
   pnpm lint && pnpm typecheck && pnpm build && pnpm test
   ```

5. Commit, then look at exactly what will become public. It must be this article, its files
   and the calendar:

   ```bash
   git log --oneline origin/main..HEAD
   git diff --stat origin/main HEAD
   git config core.hooksPath    # must print .githooks
   ```

6. Push, open a pull request and merge it. Vercel builds `main` and publishes the article.

**Check it on the live site:** the article opens, its images show and its attachments
download, it has its place on `/writing`, `/sitemap.xml` lists it, and its
page source has no `noindex`.

**Rebuild without a change:** in Vercel, open the latest production deployment and choose
Redeploy. This is needed only if an approved article was merged before its date, or if the
release build started before midnight.

**If a release is late,** use the real date. Put it in the article's `published` field and
in the Published column of the calendar. The editorial date stays. Then check articles that link to it: an earlier one can no longer do so until it is updated.

**To take an article back,** revert the merge. Its page and files leave the site, but stay in
the public Git history.

### Automatic releases

**A proposal. Not set up and not tested.** Approved articles would be merged early and stay
hidden until a scheduled build. That needs, in this order:

1. A private repository, or the merged text is readable at once. The owner decides.
2. A [Vercel deploy hook](https://vercel.com/docs/deploy-hooks) for `main`, on the project
   that serves the domain. Its address starts a deployment for anyone who has it, so it is
   stored as a GitHub secret.
3. A scheduled workflow that calls it:

```yaml
name: Publish scheduled articles
on:
  schedule:
    # Every Sunday, well past midnight, to avoid the busy start of the hour.
    - cron: '23 6 * * 0'
      timezone: Africa/Cairo
  workflow_dispatch:
permissions: {}
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: curl --fail --silent --show-error -X POST "$HOOK"
        env:
          HOOK: ${{ secrets.VERCEL_DEPLOY_HOOK }}
```

4. One supervised release. GitHub can [delay or drop scheduled
   runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule),
   so the check on the live site stays.
