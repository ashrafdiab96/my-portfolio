---
title: Designing Human-in-the-Loop Workflows for AI Agents
summary: An approval button is not a safeguard if people learn to press it without looking. How to decide what needs approval, and build it so the decision holds.
category: AI Engineering
tags: AI agents, Human-in-the-loop, Workflow design, Security
editorial: 2026-06-28
published: 2026-12-27
updated: 2026-12-27
status: published
---

"A human approves it" is the standard answer to the question of agent safety. It is a good answer only if the person sees what they are approving, has time to think about it, and gets exactly what they approved. Many approval steps fail at least one of those.

I have built approval workflows for AI-generated advertising, where hooks, scripts, narration and audio are reviewed before any video is generated. Creative work and ad budgets make the trade-offs easy to see. The code below is written for this article. It is not from that product and does not describe how it works. It was run against PostgreSQL and a simulated ad platform, including simultaneous calls, lost replies, lookups that keep failing and the cases where it should refuse.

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

Checking for changes just before acting makes that gap smaller. It does not close it, because publishing happens later, in another process. What closes it is content that cannot change. An edit writes a new version and leaves the old one alone, and an approval belongs to one version.

```ts
import { createHash } from 'node:crypto'
import { and, asc, eq, gt, inArray, lte, sql } from 'drizzle-orm'

/** Everything the ad platform will be told. Every field is required. */
type Payload = {
  platform: string
  adAccountId: string
  script: string
  videoSha256: string
  audience: string
  destination: string
  currency: string
  dailyBudgetCents: number
  startsAt: string
  endsAt: string
}

const hashOf = (payload: Payload) =>
  createHash('sha256')
    .update(JSON.stringify(Object.entries(payload).sort(([a], [b]) => (a < b ? -1 : 1))))
    .digest('hex')
```

The payload is everything that affects the outcome, not only the text. Approving a script at 50 a day should not cover the same script at 500, or the same ad sent from another account. The video is identified by a hash of the file, because a URL can serve something different tomorrow.

The hash covers whatever is in the payload, so a new field cannot be forgotten. The keys are sorted because a `jsonb` column does not keep their order. That is enough for a flat payload; nested objects need sorting at every level.

If versions never change, the hash can look redundant. The version id says which row was approved, and the hash says what was in it. The two disagree only if something went around the application, such as a migration or a manual fix, and that is when publishing should stop. The database can enforce the rest:

```sql
-- The application can add and read versions. It cannot change one.
revoke update, delete, truncate on campaign_versions from app_user;

-- One open approval per version, and one publication per version, ever.
create unique index one_open_approval on approvals (version_id)
  where status in ('pending', 'approved');
create unique index one_publication on publish_jobs (version_id);
```

The cost is storage, and a rule people will notice: publishing the same content a second time needs a new version and a new approval. For something that spends money, I think that is right.

## Treat waiting as a state

An approval can take thirty seconds or three days. If the workflow is a function waiting for an answer, a deployment loses it. Save the state, stop, and let the decision start the next step.

| State | Meaning | Can become |
| --- | --- | --- |
| `pending` | Waiting for a person | `approved`, `rejected`, `superseded` |
| `approved` | This exact version may be published | `used`, `superseded` |
| `rejected` | Decided, and final | |
| `superseded` | A newer version exists | |
| `used` | Spent on one publishing job | |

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
        eq(approvals.payloadHash, shownHash),
        gt(approvals.expiresAt, new Date()),
      ),
    )
    .returning()

  if (!decided) throw new Error('This item changed, expired or was already decided')
  return decided
}
```

The conditions in the `where` clause do the work. Only one update can move the row out of `pending`, only while it is still valid, only in the reviewer's own workspace, and only if the hash sent back by the review screen is the one being approved. Reading the row first and updating it afterwards would leave a gap between the two.

Depending on the risk, add a rule that the person who asked for an approval cannot also grant it.

## Withdraw approval when the content changes

The approved version is safe from edits. Reviewers still need to see that a decision no longer counts, and nobody wants an outdated ad to go live because it was approved first. An edit adds a version, withdraws open approvals and stops a job that has not started, all in one transaction.

```ts
async function editCampaign(user: User, campaignId: string, payload: Payload) {
  if (!user.canEdit) throw new Error('You cannot edit campaigns')

  return db.transaction(async (tx) => {
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), eq(campaigns.workspaceId, user.workspaceId)))
      .for('update')
    if (!campaign) throw new Error('Campaign not found')

    const [version] = await tx
      .insert(campaignVersions)
      .values({ workspaceId: user.workspaceId, campaignId, payload })
      .returning()
    await tx
      .update(campaigns)
      .set({ currentVersionId: version.id })
      .where(eq(campaigns.id, campaignId))

    await tx
      .update(approvals)
      .set({ status: 'superseded' })
      .where(
        and(
          eq(approvals.campaignId, campaignId),
          inArray(approvals.status, ['pending', 'approved']),
        ),
      )
    await tx
      .update(publishJobs)
      .set({ status: 'stopped', reason: 'The campaign was edited' })
      .where(and(eq(publishJobs.campaignId, campaignId), eq(publishJobs.status, 'queued')))

    return version
  })
}
```

A job that a worker has already picked up is left alone. It publishes the version that was approved, and the edit waits for its own approval. Interrupting it would be worse, because nobody would know whether the ad went out.

## Spend the approval and record the job together

Asking for publication is an action of its own, with its own permission. Someone who may edit a campaign, or approve one, should not be able to publish it as a side effect.

One function decides whether approved content may be published. It is used here and again in the worker, so the two cannot drift apart.

```ts
type Db = Pick<typeof db, 'select'>

class Refused extends Error {}

async function loadApproved(tx: Db, workspaceId: string, approvalId: string) {
  const [row] = await tx
    .select({
      payload: campaignVersions.payload,
      approvedHash: approvals.payloadHash,
      expiresAt: approvals.expiresAt,
      account: adAccounts,
    })
    .from(approvals)
    .innerJoin(
      campaignVersions,
      and(
        eq(campaignVersions.id, approvals.versionId),
        eq(campaignVersions.workspaceId, approvals.workspaceId),
      ),
    )
    // An account id inside a payload proves nothing about who owns the account.
    .innerJoin(
      adAccounts,
      and(
        eq(adAccounts.id, sql`${campaignVersions.payload} ->> 'adAccountId'`),
        eq(adAccounts.workspaceId, approvals.workspaceId),
      ),
    )
    .where(
      and(
        eq(approvals.id, approvalId),
        eq(approvals.workspaceId, workspaceId),
        eq(approvals.status, 'used'),
      ),
    )

  if (!row) throw new Refused('No approved version, or the ad account is not connected')
  if (hashOf(row.payload) !== row.approvedHash) {
    throw new Refused('The content is not what was approved')
  }
  if (row.payload.dailyBudgetCents > DAILY_LIMIT_CENTS) throw new Refused('Over the budget limit')
  return row
}

async function requestPublish(user: User, campaignId: string, versionId: string) {
  if (!user.canPublish) throw new Error('You cannot publish campaigns')

  return db.transaction(async (tx) => {
    // The lock makes edits and other publish requests wait their turn.
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(campaigns.workspaceId, user.workspaceId),
          eq(campaigns.currentVersionId, versionId),
        ),
      )
      .for('update')
    if (!campaign) throw new Error('This campaign has changed, or does not exist')

    const [approval] = await tx
      .update(approvals)
      .set({ status: 'used' })
      .where(
        and(
          eq(approvals.versionId, versionId),
          eq(approvals.workspaceId, user.workspaceId),
          eq(approvals.status, 'approved'),
          gt(approvals.expiresAt, new Date()),
        ),
      )
      .returning()
    if (!approval) throw new Error('This version has no valid approval')

    await loadApproved(tx, user.workspaceId, approval.id)

    const [job] = await tx
      .insert(publishJobs)
      .values({
        workspaceId: user.workspaceId,
        campaignId,
        versionId,
        approvalId: approval.id,
        requestedBy: user.id,
      })
      .returning()
    return job
  })
}
```

If two calls arrive together, one uses the approval and the other finds none. If any check refuses, the transaction rolls back and the approval is still unspent. There is never a used approval without a job, or a job without an approval.

The budget is read from the approved payload and never from the campaign as it is now. Checking one number and publishing another is the same bug again.

## Publish what was approved

The transaction above does not call the ad platform. An API call cannot be rolled back, and holding a database lock while waiting for someone else's server is a poor trade. A worker makes the call later, which means the job has states too.

| Job state | Meaning |
| --- | --- |
| `queued` | No call has been made |
| `sending` | A worker holds it for a limited time |
| `unknown` | A call was made and the result was lost |
| `published` | The platform's id for the campaign is saved |
| `stopped` | Ended before anything was sent, or refused by the platform |
| `needs_person` | A call may have worked, and the worker has stopped trying |

```ts
const HOLD_MS = 2 * 60_000 // Longer than one whole run, lookup and call together.
const MAX_ATTEMPTS = 8 // Every claim counts, even one that ends in a crash.
const MAX_WAIT_MS = 30 * 60_000
const KEY_LIFETIME_MS = 20 * 60 * 60_000 // Shorter than the platform keeps a key.

async function claimJob() {
  return db.transaction(async (tx) => {
    const [next] = await tx
      .select({ id: publishJobs.id })
      .from(publishJobs)
      .where(
        and(
          inArray(publishJobs.status, ['queued', 'sending', 'unknown']),
          lte(publishJobs.retryAt, new Date()), // Defaults to now() on a new job.
        ),
      )
      .orderBy(asc(publishJobs.createdAt))
      .limit(1)
      .for('update', { skipLocked: true })
    if (!next) return

    const [job] = await tx
      .update(publishJobs)
      .set({
        status: 'sending',
        attempts: sql`${publishJobs.attempts} + 1`,
        retryAt: new Date(Date.now() + HOLD_MS),
      })
      .where(eq(publishJobs.id, next.id))
      .returning()
    return job
  })
}

type Job = typeof publishJobs.$inferSelect

/** Changes nothing if another worker has taken the job over since. */
const saveIfHeld = (job: Job, changes: Partial<Job>) =>
  db
    .update(publishJobs)
    .set(changes)
    .where(
      and(
        eq(publishJobs.id, job.id),
        eq(publishJobs.status, 'sending'),
        eq(publishJobs.attempts, job.attempts),
      ),
    )
    .returning()

async function runNextJob(platform: AdPlatform) {
  const job = await claimJob()
  if (!job) return

  // Once a call may have gone out, "it was not published" is a guess.
  const calledBefore = job.firstCallAt !== null
  let mayExist = calledBefore
  const giveUp = (reason: string) =>
    saveIfHeld(job, { status: mayExist ? 'needs_person' : 'stopped', reason })

  try {
    if (job.attempts > MAX_ATTEMPTS) {
      await giveUp('The last attempt never finished')
      return
    }
    const { payload, account, expiresAt } = await loadApproved(db, job.workspaceId, job.approvalId)

    if (job.firstCallAt) {
      const existing = await platform.findByReference(account, job.id)
      if (existing) {
        await saveIfHeld(job, { status: 'published', externalId: existing.id })
        return
      }
      const keyExpired = Date.now() > job.firstCallAt.getTime() + KEY_LIFETIME_MS
      if (!platform.acceptsIdempotencyKey || keyExpired || job.attempts === MAX_ATTEMPTS) {
        await giveUp('A call was made and no campaign was found')
        return
      }
    }
    if (expiresAt <= new Date()) {
      await giveUp('The approval expired before publishing')
      return
    }

    // Saved before the call, so a crash cannot hide that one may have been made.
    if (!job.firstCallAt) {
      const [held] = await saveIfHeld(job, { firstCallAt: new Date() })
      if (!held) return
    }
    mayExist = true
    const created = await platform.createCampaign(account, payload, {
      reference: job.id,
      idempotencyKey: job.id,
    })
    await saveIfHeld(job, { status: 'published', externalId: created.id })
  } catch (error) {
    if (error instanceof Refused || error instanceof PlatformRejected) {
      // A clear refusal creates nothing, so only an earlier call is in doubt.
      mayExist = calledBefore
      await giveUp(error.message)
      return
    }
    // A timeout is not a failure. The campaign may exist.
    if (job.attempts >= MAX_ATTEMPTS) {
      await giveUp(String(error))
      return
    }
    await saveIfHeld(job, {
      status: mayExist ? 'unknown' : 'queued',
      reason: String(error),
      retryAt: new Date(Date.now() + Math.min(30_000 * 2 ** job.attempts, MAX_WAIT_MS)),
    })
  }
}
```

The worker never reads the campaign, only the approved version, so no edit can reach it. It repeats the checks because time has passed: the limit may be lower, the account may be disconnected, or the row may have been altered.

An approval has to be valid when the first call goes out, not only when the job was created. Otherwise a queue that was stuck over the weekend publishes Friday's offer on Monday. A retry looks for an existing campaign first, even after the expiry date, because that is a question about the past. It creates nothing new once the approval has expired.

Looking can fail too, and a failed lookup is not a "no". The code sends nothing in that case and tries again later, within limits. Every claim counts as an attempt, so a lookup that keeps failing, or a worker that keeps crashing, uses up the same allowance as a lost reply. The wait doubles each time, up to half an hour. When the attempts run out, the job is `stopped` if no call was ever made, and `needs_person` if one may have worked.

The worker never picks up a `needs_person` job again. Someone searches the ad account for the job id and records what they find. If there is no campaign, publishing it takes a new version and a new approval, like any other repeat.

## Know what the database cannot promise

The database guarantees one job per version. It cannot guarantee one campaign, because the platform is not part of the transaction. The worker can crash after the platform has said yes and before the answer is saved. "Exactly once" is not on offer. What you can have is an attempt that is safe to repeat, and an honest state for when you do not know.

- **With an idempotency key.** Every attempt sends the job id as the key, so the platform treats a repeat as the same request. Keys expire, and support differs, so set `KEY_LIFETIME_MS` below what your platform documents. It is counted from just before the first call. After that the code may still look, but it creates nothing.
- **With a lookup only.** Put the job id somewhere you can search for later, such as the campaign name. If the campaign is there, save its id. If it is not, the first call may still be on its way, so the code asks a person instead of creating another.
- **With neither.** Never retry automatically after a lost reply. Choose the gap over the duplicate, because a missing ad is easier to fix than two that both spend.

If the platform can create a campaign paused, use that: create it, save its id, then switch it on. A duplicate that stays paused costs nothing, and switching on the same campaign twice does no harm.

Finally, compare the two sides on a schedule. List the campaigns in the ad account, match them to jobs by reference, and report anything that appears on one side only. This finds the cases that nobody thought of.

## Design the review for the reviewer

The quality of the decision depends on the screen. A useful review shows:

- the exact content that will be used, not a summary of it
- what will happen on approval, including where and at what cost
- what changed since the last version
- anything the automated rules were unsure about

Give people more than two options. If the only choices are approve and reject, someone who wants to change one word will approve something slightly wrong. Let them edit, and treat the edit as a new version. Ask for a short reason on rejection, too, since it is the most useful feedback the generation step can get.

## Enforce it outside the model

A prompt that says "always ask before publishing" is a request. Content the agent reads can contradict it, and one day the model will follow the content.

The rule belongs in the code that performs the action. The publishing function requires a valid approval and permission to publish, and refuses without them, whoever is calling. The agent should not have a tool that approves its own work, and its credentials should not allow it to publish directly. If it can go around the checkpoint, the checkpoint is decoration.

Hard limits sit under the approval, for the day the person makes a mistake too. In the code above, the budget limit applies even to a campaign that someone approved. Set the same cap in the ad platform as well, if it offers one, so that a bug in your own code has a limit.

## Check that people are still deciding

Once a workflow is live, look at how it is used:

- **Approval rate.** If almost everything is approved, the step may be unnecessary, or nobody is reading.
- **Time to decide.** A two-second review of a sixty-second script did not happen.
- **Problems after approval.** These show what the review screen fails to reveal.

A step that is always approved, for actions that can be undone, is a candidate for removal. Taking out checkpoints that do nothing is part of keeping the others meaningful.

## Common mistakes

- **Approving an id.** "Campaign 42 is approved" says nothing about what campaign 42 contained at the time.
- **Queueing an id.** A job that says "publish campaign 42" publishes whatever campaign 42 contains when the worker gets to it.
- **Treating a timeout as a failure.** The request may have worked, and trying again blindly can publish twice.
- **Checking in the interface only.** Disabling the Publish button does not protect the endpoint behind it.
- **Reusable approvals.** An approval that is never used up will publish the same campaign as often as something retries.
- **Asking the model whether approval was given.** The answer has to come from the database.

## Takeaways

1. Ask for approval based on consequence, not on model confidence.
2. Review early, while changes are cheap.
3. Tie each approval to a version that cannot change, use it once, and publish that version and nothing else.
4. Store waiting as state, and let silence mean no.
5. Expect lost replies. Look before you retry, and admit when you do not know.
6. Enforce the rule in code the model cannot change.

## References

- [OWASP: excessive agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)
- [OWASP: prompt injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- [PostgreSQL: explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [PostgreSQL: SELECT and SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html)
- [Stripe: idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [Transactional outbox pattern](https://microservices.io/patterns/data/transactional-outbox.html)
