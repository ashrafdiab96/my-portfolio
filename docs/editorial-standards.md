# Editorial standards

For the articles in `content/articles/`, including the series *Engineering for
Cost-Efficient SaaS*. The file format is in the [README](../README.md#write-an-article).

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

Link only to articles with the same or an earlier date. A test enforces it, so a link can
never point to a page that is not public yet. "Related articles" follows the publication
rule by itself.

## Before release

1. Facts, figures and contributions checked against evidence.
2. Employer approval recorded, where it applies.
3. Examples run, links opened.
4. Read once for confidentiality only.
5. `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm test` pass.
6. Read on a phone and on a desktop in a local build.

## Dates

- Dates are in Africa/Cairo and change at midnight there. Egypt uses summer time, which
  the code handles.
- An article is dated when it becomes public. Never give one an earlier date, and never
  redate one that readers have already seen. Use `updated` for later changes.
- If a release slips, move the date to the real one.

## Releasing an article

Nothing is released by the date alone. The site needs a build on or after it, and pushing
the text to this public repository already publishes it.

**While the repository is public:** keep the article on a branch that has not been pushed.

1. On or after the date, in Cairo, finish the checklist above.
2. Merge the article into `main` and push. Vercel builds and publishes it.
3. Open the article, `/writing`, the homepage and `/sitemap.xml` on the live site.

**If the repository becomes private,** approved articles can be merged early. They stay
hidden until a build on or after their date. Start that build by hand (in Vercel, open the
latest production deployment and choose Redeploy), or on a schedule.

### A scheduled build

**Proposal only. Not set up and not tested.** It needs a private repository first. A GitHub
Actions schedule calls a [Vercel deploy hook](https://vercel.com/docs/deploy-hooks):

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

The hook address starts a deployment for anyone who has it, so it is a secret. GitHub can
[delay or drop scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule),
so step 3 above still applies.
