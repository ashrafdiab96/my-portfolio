---
title: Designing Human-in-the-Loop Workflows for AI Agents
summary: An approval button is not a safeguard if people learn to press it without looking. How to decide what needs approval, and build it so the decision holds.
category: AI Engineering
tags: AI agents, Human-in-the-loop, Workflow design, Security
published: 2026-12-27
status: published
---

"A human approves it" is the standard answer to the question of agent safety. It is a good answer only if the person sees what they are approving, has time to think about it, and gets exactly what they approved. Many approval steps fail at least one of those.

I have built approval workflows for AI-generated advertising, where hooks, scripts, narration and audio are reviewed before any video is generated. Creative work and ad budgets make the trade-offs easy to see. The code below is written for this article and is not from that product. It was run against a PostgreSQL-compatible database, including the cases where it should refuse.

## Decide by consequence

The first question is which steps need a person. Asking for approval everywhere feels safe and is not, because people who approve fifty harmless things a day stop reading.

Two properties of an action matter most: whether it can be undone, and who is affected.

| Action | Reversible | Who sees it | Control |
| --- | --- | --- | --- |
| Summarise a document | Yes | The user | None |
| Draft a reply | Yes | The user | None: the draft is the review |
| Update an internal record | Usually | The team | Log it and offer undo |
| Publish an ad | Partly | The public | Approval |
| Raise a budget | No, once spent | The business | Approval and a hard limit |

The model's own confidence is missing from this table on purpose. A confident model can be wrong, and the consequence is the same.

## Put the checkpoint before the expensive step

In a generation pipeline, every stage depends on the one before it. A video depends on narration, narration on a script, and a script on an idea. If review happens at the end, a weak idea costs a full render before anyone notices.

```flow
Review happens while a change is still cheap.
Generate: Hook | Script | Narration
Check: !Automated rules
Review: !Person decides
Produce: Video
Release: !Budget limit | Publish
```

The cost is that reviewers judge a video by its script, and some problems only appear on screen. A lighter second look at the finished video covers that, and by then most rejections have already happened cheaply.

Run automated rules before the person. Length limits, banned claims and missing fields do not need human judgement, and each one a reviewer has to catch takes attention away from the things only they can see.

## Approve a version, not an idea

This is the bug I would look for first in any approval system. A person approves a script. Someone edits it, or a retry regenerates it. The workflow continues, because the status still says "approved". What gets published is something nobody approved.

An approval has to be tied to exact content. Hash everything that affects the outcome when it is shown, store the hash with the decision, and check it again just before acting.

```ts
import { createHash } from 'node:crypto'
import { and, eq, gt, inArray } from 'drizzle-orm'

type Campaign = {
  script: string
  audience: string
  destination: string
  dailyBudgetCents: number
}

const hashOf = ({ script, audience, destination, dailyBudgetCents }: Campaign) =>
  createHash('sha256')
    .update(JSON.stringify([script, audience, destination, dailyBudgetCents]))
    .digest('hex')
```

For an ad, that means the budget, audience and destination as well as the text. Approving a script at 50 a day should not cover the same script at 500. The fields go into an array so that their order is fixed, and the same content always gives the same hash.

## Treat waiting as a state

An approval can take thirty seconds or three days. If the workflow is a function waiting for an answer, a deployment loses it. Save the state, stop, and let the decision start the next step.

| State | Meaning | Can become |
| --- | --- | --- |
| `pending` | Waiting for a person | `approved`, `rejected`, `superseded` |
| `approved` | This exact version may be published | `used`, `superseded` |
| `rejected` | Decided, and final | |
| `superseded` | The content changed after it was shown | |
| `used` | Spent on one publication | |

Expiry is a date and not a state, so nothing depends on a scheduled job running on time. An expired approval simply stops matching. Decide what silence means as well: a pending item that expires should mean "no". An approval given on Friday for a time-limited offer may be wrong by Monday.

The transition has to be safe when two people click at once:

```ts
async function decide(
  user: User,
  approvalId: string,
  shownHash: string,
  decision: 'approved' | 'rejected',
) {
  if (!user.canApprove) throw new Error('You cannot approve campaigns')

  const [decided] = await db
    .update(approvals)
    .set({ status: decision, decidedBy: user.id, decidedAt: new Date() })
    .where(
      and(
        eq(approvals.id, approvalId),
        eq(approvals.workspaceId, user.workspaceId),
        eq(approvals.status, 'pending'),
        eq(approvals.contentHash, shownHash),
        gt(approvals.expiresAt, new Date()),
      ),
    )
    .returning()

  if (!decided) throw new Error('This item changed, expired or was already decided')
  return decided
}
```

The conditions in the `where` clause do the work. Only one update can move the row out of `pending`, only while it is still valid, only in the reviewer's own workspace, and only if the content is what the reviewer saw. Reading the row first and updating it afterwards would leave a gap between the two.

Depending on the risk, add a rule that the person who asked for an approval cannot also grant it.

## Withdraw approval when the content changes

The hash already protects the publishing step. Reviewers still need to see that a decision no longer counts, so an edit withdraws open approvals in the same transaction.

```ts
async function editCampaign(user: User, campaignId: string, change: Partial<Campaign>) {
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(campaigns)
      .set(change)
      .where(and(eq(campaigns.id, campaignId), eq(campaigns.workspaceId, user.workspaceId)))
      .returning()
    if (!updated) throw new Error('Campaign not found')

    await tx
      .update(approvals)
      .set({ status: 'superseded' })
      .where(
        and(
          eq(approvals.campaignId, campaignId),
          inArray(approvals.status, ['pending', 'approved']),
        ),
      )
  })
}
```

## Check again at the moment of action

Time passes between approval and publishing. The budget may have been edited, or the approval may have expired. The last check belongs in the function that publishes, right before it acts.

```ts
async function requestPublish(user: User, campaignId: string) {
  await db.transaction(async (tx) => {
    // The lock stops an edit from landing between the check and the job.
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), eq(campaigns.workspaceId, user.workspaceId)))
      .for('update')
    if (!campaign) throw new Error('Campaign not found')
    if (campaign.dailyBudgetCents > DAILY_LIMIT_CENTS) throw new Error('Over the budget limit')

    // Uses the approval up, so it can start one publication and no more.
    const [approval] = await tx
      .update(approvals)
      .set({ status: 'used' })
      .where(
        and(
          eq(approvals.campaignId, campaign.id),
          eq(approvals.status, 'approved'),
          eq(approvals.contentHash, hashOf(campaign)),
          gt(approvals.expiresAt, new Date()),
        ),
      )
      .returning()
    if (!approval) throw new Error('This version has not been approved')

    await tx.insert(publishJobs).values({ approvalId: approval.id, campaignId: campaign.id })
  })
}
```

This function does four jobs in one transaction. It locks the campaign, applies a hard budget limit, uses up an approval that matches the current content, and records the work to be done. If two calls arrive together, the second one finds no approved row.

It does not call the ad platform. An API call cannot be rolled back with the transaction, so a worker reads the job and makes the call afterwards. Give the platform an idempotency key if it accepts one, with the approval id as a natural choice. If the call times out, find out whether the campaign exists before creating it again.

## Design the review for the reviewer

The quality of the decision depends on the screen. A useful review shows:

- the exact content that will be used, not a summary of it
- what will happen on approval, including where and at what cost
- what changed since the last version
- anything the automated rules were unsure about

Give people more than two options. If the only choices are approve and reject, someone who wants to change one word will approve something slightly wrong. Let them edit, and treat the edit as a new version. Ask for a short reason on rejection, too, since it is the most useful feedback the generation step can get.

## Enforce it outside the model

A prompt that says "always ask before publishing" is a request. Content the agent reads can contradict it, and one day the model will follow the content.

The rule belongs in the code that performs the action. The publishing function requires a valid approval and refuses without one, whoever is calling. The agent should not have a tool that approves its own work, and its credentials should not allow it to publish directly. If it can go around the checkpoint, the checkpoint is decoration.

Hard limits sit under the approval, for the day the person makes a mistake too. In the code above, the budget limit applies even to a campaign that someone approved. Set the same cap in the ad platform as well, if it offers one, so that a bug in your own code has a limit.

## Check that people are still deciding

Once a workflow is live, look at how it is used:

- **Approval rate.** If almost everything is approved, the step may be unnecessary, or nobody is reading.
- **Time to decide.** A two-second review of a sixty-second script did not happen.
- **Problems after approval.** These show what the review screen fails to reveal.

A step that is always approved, for actions that can be undone, is a candidate for removal. Taking out checkpoints that do nothing is part of keeping the others meaningful.

## Common mistakes

- **Approving an id.** "Campaign 42 is approved" says nothing about what campaign 42 contained at the time.
- **Checking in the interface only.** Disabling the Publish button does not protect the endpoint behind it.
- **Reusable approvals.** An approval that is never used up will publish the same campaign as often as something retries.
- **Asking the model whether approval was given.** The answer has to come from the database.

## Takeaways

1. Ask for approval based on consequence, not on model confidence.
2. Review early, while changes are cheap.
3. Tie each approval to an exact version, use it once, and check it again just before acting.
4. Store waiting as state, and let silence mean no.
5. Enforce the rule in code the model cannot change.

## References

- [OWASP: excessive agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)
- [OWASP: prompt injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- [PostgreSQL: explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [Transactional outbox pattern](https://microservices.io/patterns/data/transactional-outbox.html)
