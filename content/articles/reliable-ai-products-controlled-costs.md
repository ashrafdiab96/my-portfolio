---
title: Building Reliable AI Products Without Uncontrolled Infrastructure Costs
summary: Putting a limit around AI work whose price you only learn afterwards, with a workflow that validates, reserves, executes and settles.
category: AI Engineering
tags: AI agents, LLM, Cost optimization, Reliability, Workflow design
editorial: 2026-12-27
published: 2026-12-27
status: published
---

A normal web request costs almost nothing, and the same almost nothing every time. A request to an AI product can cost a thousand times more than the one before it, and you find out how much after it has finished. The customer pressed the same button both times.

That is why reliability and cost are one subject here. In most software, a duplicate request is a bug report. In an AI product it is also a second charge. A retry that hides an error from the user does not hide it from the invoice. An agent that cannot find the answer does not fail. It keeps looking.

I work on this kind of product at Minvo: [AI workflows in Hive](/work/hive), script and video features in [Storytime](/work/storytime), and an [Ads Manager](/work/ads-manager) with checks and approval ahead of video generation and safeguards on budgets. This article collects what I would want in place before any expensive AI feature goes live. The code is written for this article around an invented narration product. It does not show how any of those systems work, and every price in it is made up.

It is also the last article of the series *Engineering for Cost-Efficient SaaS*, so it ends with what the earlier ones add up to.

## Why the cost moves

Four things vary at once, and they multiply:

- **Size.** Tokens in and tokens out, or seconds of audio and video.
- **Steps.** A fixed chain has a known number of calls. An agent decides for itself how many it needs.
- **Attempts.** Retries after errors, and repeats after a result that was not good enough.
- **Price per unit.** It depends on the model, and on whether part of the input was cached.

A demo has a small input, one step, one attempt and one model. Production has the tail of all four. An average hides it, so look at the most expensive one percent of runs. That is usually where the money is, and often where the bugs are.

It also helps to separate two bills that behave differently:

| | Model and generation APIs | Your own infrastructure |
| --- | --- | --- |
| Grows with | Each unit of work | Capacity you decided to have |
| When idle | Zero | The same as when busy |
| When something loops | Grows without a limit | Gets slow, then stops |
| Limit | One you must build | The size of the machine |

The third row is the important one. A runaway loop on your own server is an outage, and somebody notices. A runaway loop against an API works perfectly, at any scale, until the invoice arrives. The API side needs a limit that the machine side has by nature.

## Spend later

The cheapest expensive call is the one you did not need to make. Order the steps by price, and give each one a chance to stop the rest.

```flow
Each step is cheaper than the next, and may end the run.
Validate: !Shape and limits | !Permission
Estimate: Highest possible cost
Approve: !Person sees input and price
Reserve: !Budget has room
Execute: One key | Lookup before retry
Settle: Actual cost | Release the rest
Reconcile: !Compare with the provider's bill
```

**Validate before you call.** An empty script, an unsupported language or a video of nine hours can be refused by ordinary code in a millisecond. It is surprising how many products let a model discover it.

**Generate the cheap version first.** Text costs little, audio more, and video the most. If a person is going to judge the idea, let them judge the script. I described the approval step itself, with versions that cannot change underneath the reviewer, in [Designing Human-in-the-Loop Workflows for AI Agents](/writing/human-in-the-loop-ai-agents). It is a safety measure, and it is one of the better cost measures too.

**Know the maximum.** You cannot know what a call will cost, but you can usually bound it. Limit the output tokens, the number of steps, and the seconds of media. The price of the largest allowed result is the ceiling. If no ceiling can be calculated, the design is not finished.

## A run that cannot overspend

The rest of this section is one example: turning a script into narration, with an external provider that charges per second. It uses two tables.

```sql
create table budgets (
  workspace_id bigint primary key,
  limit_micros bigint not null,
  reserved_micros bigint not null default 0 check (reserved_micros >= 0),
  spent_micros bigint not null default 0
);

create table ai_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id bigint not null references budgets,
  request_key text not null,
  input jsonb not null,
  input_hash text not null,
  ceiling_micros bigint not null,
  state text not null default 'awaiting_approval' check (state in
    ('awaiting_approval', 'queued', 'running', 'succeeded', 'failed', 'needs_person')),
  approved_by text,
  attempts int not null default 0,
  first_call_at timestamptz,
  run_after timestamptz not null default now(),
  cost_micros bigint,
  output jsonb,
  reason text,
  unique (workspace_id, request_key)
);
```

Amounts are whole millionths of a currency unit. Prices per token are tiny fractions, and adding thousands of rounded decimals gives a total that matches nobody's invoice.

A budget has two numbers and not one. `spent` is money that is gone. `reserved` is money that running work may still use. A check that looks only at what has been spent lets fifty requests start in the same second, each of them well within the limit.

### Submit once

```ts
import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from 'pg'
import { z } from 'zod'

const Input = z.strictObject({
  script: z.string().trim().min(20).max(4000),
  language: z.enum(['en', 'ar', 'de']),
  maxSeconds: z.int().min(5).max(300),
})
const Output = z.object({ audioUrl: z.url(), seconds: z.number().positive() })

const MICROS_PER_SECOND = 2_000

/** Creates a run, or returns the one this request already created. Costs nothing. */
export async function submit(pool: Pool, workspaceId: number, requestKey: string, raw: unknown) {
  const input = Input.parse(raw) // Also puts the fields in a fixed order for the hash.
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex')

  const inserted = await pool.query(
    `insert into ai_runs (workspace_id, request_key, input, input_hash, ceiling_micros)
     values ($1, $2, $3, $4, $5) on conflict do nothing returning *`,
    [workspaceId, requestKey, input, hash, input.maxSeconds * MICROS_PER_SECOND],
  )
  if (inserted.rows[0]) return inserted.rows[0]

  const { rows } = await pool.query(
    'select * from ai_runs where workspace_id = $1 and request_key = $2',
    [workspaceId, requestKey],
  )
  if (rows[0].input_hash !== hash) throw new Error('This key was used for a different request')
  return rows[0]
}
```

The browser creates the request key when the form opens, and not when the button is pressed. A double click and a retry by a proxy then arrive with the same key, and get the same run. Keep the key with the saved draft, so that it survives a refresh, and make a new one when the input changes after it was sent.

Comparing the hash catches the opposite mistake, one key for two different requests. Without it, a customer who changed the script would be handed the old narration.

### Approve and reserve together

```ts
async function transaction<T>(pool: Pool, work: (tx: PoolClient) => Promise<T>): Promise<T> {
  const tx = await pool.connect()
  try {
    await tx.query('begin')
    const result = await work(tx)
    await tx.query('commit')
    return result
  } catch (error) {
    await tx.query('rollback')
    throw error
  } finally {
    tx.release()
  }
}

/** `shownHash` comes from the review screen, so nobody approves something else. */
export function approve(
  pool: Pool,
  workspaceId: number,
  runId: string,
  shownHash: string,
  userId: string,
) {
  return transaction(pool, async (tx) => {
    const { rows } = await tx.query(
      `update ai_runs set state = 'queued', approved_by = $4, run_after = now()
       where id = $1 and workspace_id = $2 and input_hash = $3 and state = 'awaiting_approval'
       returning ceiling_micros`,
      [runId, workspaceId, shownHash, userId],
    )
    if (!rows[0]) throw new Error('This run changed or was already decided')

    const reserved = await tx.query(
      `update budgets set reserved_micros = reserved_micros + $2
       where workspace_id = $1 and spent_micros + reserved_micros + $2 <= limit_micros`,
      [workspaceId, rows[0].ceiling_micros],
    )
    // Rolls back, so the run is still waiting and can be approved later.
    if (!reserved.rowCount) throw new Error('The budget has no room for this run')
  })
}
```

The check and the reservation are one statement on one row. When two approvals arrive together, the second waits for the first, and PostgreSQL then [evaluates the condition again on the updated row](https://www.postgresql.org/docs/current/transaction-iso.html). Reading the budget first and updating it afterwards would let both through.

Check who may approve before you call this. A smaller product, or a smaller amount, may not need a person. Then the same function runs directly after `submit`, and the budget is the only gate. What should never be skipped is the reservation.

### Execute, and admit what you do not know

A call to a provider has three outcomes and not two. It worked, it was refused, or you do not know. A timeout belongs to the third group. The provider may have done the work and charged for it, and only the reply was lost.

```ts
type Result = { costMicros: number; output: unknown }

export type Provider = {
  /** The key makes a repeat the same job for the provider. */
  generate(input: unknown, key: string): Promise<Result>
  find(key: string): Promise<Result | undefined>
}

/** Refused for good. Nothing was made, and nothing was charged. */
export class Rejected extends Error {}
/** Refused for now, by a rate limit for example. Nothing was made or charged either. */
export class Busy extends Error {}

const MAX_ATTEMPTS = 8 // About two hours, with the waiting times below.
const KEY_LIFETIME_MS = 20 * 60 * 60_000 // Shorter than the provider remembers a key.

type Ending = {
  state: 'succeeded' | 'failed'
  costMicros: number
  output?: unknown
  reason?: string
}

/** Ends a run and its reservation together. Does nothing if another worker has the run now. */
function settle(
  pool: Pool,
  run: { id: string; attempts: number },
  ending: Ending,
  from = 'running',
) {
  return transaction(pool, async (tx) => {
    const { rows } = await tx.query(
      `update ai_runs set state = $4, cost_micros = $5, output = $6, reason = $7
       where id = $1 and attempts = $2 and state = $3
       returning workspace_id, ceiling_micros`,
      [
        run.id, run.attempts, from, ending.state, ending.costMicros,
        JSON.stringify(ending.output ?? null), ending.reason,
      ],
    )
    if (!rows[0]) return false
    await tx.query(
      `update budgets set reserved_micros = reserved_micros - $2, spent_micros = spent_micros + $3
       where workspace_id = $1`,
      [rows[0].workspace_id, rows[0].ceiling_micros, ending.costMicros],
    )
    return true
  })
}

export async function runNext(pool: Pool, provider: Provider) {
  // A worker that dies keeps its run for ten minutes. Then another one takes it.
  const { rows } = await pool.query(
    `with next as materialized (
       select id from ai_runs where state in ('queued', 'running') and run_after <= now()
       order by run_after limit 1 for update skip locked
     )
     update ai_runs r set state = 'running', attempts = attempts + 1,
       run_after = now() + interval '10 minutes'
     from next where r.id = next.id returning r.*`,
  )
  const run = rows[0]
  if (!run) return

  const change = async (sql: string, ...values: unknown[]) =>
    (
      await pool.query(
        `update ai_runs set ${sql} where id = $1 and attempts = $2 and state = 'running'`,
        [run.id, run.attempts, ...values],
      )
    ).rowCount === 1

  let mayHaveCharged = run.first_call_at !== null
  const giveUp = (reason: string) =>
    mayHaveCharged
      ? change(`state = 'needs_person', reason = $3`, reason) // The reservation stays.
      : settle(pool, run, { state: 'failed', costMicros: 0, reason })

  if (run.attempts > MAX_ATTEMPTS) return giveUp('Too many attempts')
  try {
    let result = mayHaveCharged ? await provider.find(run.id) : undefined
    if (!result) {
      if (mayHaveCharged && Date.now() - run.first_call_at.getTime() > KEY_LIFETIME_MS) {
        return giveUp('No result was found, and repeating is no longer safe')
      }
      // Saved before the call, so that a crash cannot hide it.
      if (!(await change('first_call_at = coalesce(first_call_at, now())'))) return
      mayHaveCharged = true
      result = await provider.generate(run.input, run.id)
    }

    const output = Output.safeParse(result.output)
    return settle(pool, run, {
      state: output.success ? 'succeeded' : 'failed',
      costMicros: result.costMicros, // An unusable result is still charged.
      output: output.data,
      reason: output.success ? undefined : 'The provider returned an unusable result',
    })
  } catch (error) {
    // A refused call charged nothing. An earlier one may still be in doubt.
    if (error instanceof Rejected || error instanceof Busy) {
      mayHaveCharged = run.first_call_at !== null
    }
    if (error instanceof Rejected) return giveUp(error.message)
    if (run.attempts >= MAX_ATTEMPTS) return giveUp(String(error))
    return change(
      `run_after = now() + make_interval(secs => $3), reason = $4,
       first_call_at = case when $5 then first_call_at end`,
      30 * 2 ** run.attempts,
      String(error),
      mayHaveCharged,
    )
  }
}
```

Five decisions in this code are worth copying even if nothing else is.

**The intention is saved before the call.** If the worker dies one line later, the next one sees `first_call_at` and asks the provider before doing anything.

**It looks before it repeats.** If the lookup finds a result, that result is used and paid for once. If it finds nothing, the call is repeated with the same key. That is safe only while the provider remembers the key, so check for how long. Stripe, as an example of a clear rule, [may remove keys after 24 hours](https://docs.stripe.com/api/idempotent_requests), and then treats the same key as a new request. If your provider offers neither keys nor a lookup, do not retry after a lost reply. Send it to a person.

**A refusal is not a doubt.** A rate limit says clearly that nothing happened, so the run goes back to the queue without a mark against it. Be strict when you write the adapter. Only answers that the provider documents as not charged belong in `Rejected` or `Busy`, and everything else is unknown.

**An unknown cost stays reserved.** A run in `needs_person` keeps its share of the budget. It feels strict, and the alternative is a budget that is generous exactly when things go wrong.

**A bad result is recorded with its price.** The provider did the work. If a failure counts as zero, your own numbers say that failures are free, and nobody will look into them.

The code leaves out one thing you will want. When the provider is down for longer than the retries last, every run that was started ends with a person. Watch the share of calls that fail, and stop calling `runNext` while it is high. A run that nobody claims uses up no attempts.

A person ends an open run with `settle` as well, after looking at the provider's dashboard:

```ts
/** For a run in 'needs_person', once somebody knows what really happened. */
export const resolve = (pool: Pool, run: { id: string; attempts: number }, ending: Ending) =>
  settle(pool, run, ending, 'needs_person')
```

If the real cost is above the ceiling, it is still recorded in full. A ledger that refuses inconvenient facts is of no use. The overrun shows that the ceiling was calculated wrongly, and the next reservation will find less room.

### Compare with the bill

Everything so far is your own opinion about the cost. Once a day, load the provider's usage report and compare it, run by run:

```ts
type Known = { id: string; state: string; costMicros: number | null }

/** `charges` is the provider's report: what it billed for each run id. */
export function reconcile(runs: Known[], charges: Map<string, number>) {
  const known = new Set(runs.map(({ id }) => id))
  return {
    /** Charged without any run of ours. Something calls the provider around the budget. */
    unknown: [...charges.keys()].filter((id) => !known.has(id)),
    /** Finished, with a different amount on the two sides. */
    different: runs
      .filter(({ costMicros }) => costMicros !== null)
      .filter(({ id, costMicros }) => (charges.get(id) ?? 0) !== costMicros)
      .map(({ id }) => id),
    /** Waiting for a person, and here is the answer. */
    answered: runs
      .filter(({ id, state }) => state === 'needs_person' && charges.has(id))
      .map(({ id }) => id),
    /** Waiting, and never charged. Once the report covers their day, resolve them at zero. */
    uncharged: runs
      .filter(({ id, state }) => state === 'needs_person' && !charges.has(id))
      .map(({ id }) => id),
  }
}
```

The first list is the one to alert on. It finds the script with its own API key, the test environment that uses the production account, and the feature that was added in a hurry.

Many model APIs report usage per project or key, and not per request. Then compare totals per day and per key, and give each environment and each feature a key of its own. Set the provider's own spending limit too, if it has one. It is the last line, for the day your code is the problem.

## Fewer tokens for the same answer

With the limits in place, making each run cheaper is ordinary engineering.

**Send what the step needs.** Context grows by habit. Somebody adds the whole transcript "to be safe", and an agent carries every earlier tool result along. Each step then pays again for everything before it. Give each step its own input, return short tool results with an id for the details, and summarise a long history at a fixed size. It is also better for quality, because the relevant part is easier to find.

**Put the stable part first.** Prompt caching makes repeated input much cheaper, and it works on an [exact prefix](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). A date or a user name in the first line changes the prefix for everybody. Instructions and tool definitions go first, and whatever changes goes last. Writing to the cache may cost more than normal input, so measure the hit rate. A prefix that is used once is more expensive with caching than without.

**Use structured outputs, and still check.** A schema removes a whole class of repair calls. It does not cover everything: a refusal or an answer cut off at the token limit [may not match it](https://developers.openai.com/api/docs/guides/structured-outputs). A valid structure can also hold a wrong value. Check the meaning in code, and allow one repair attempt that includes the error, not five.

**Limit the agent, not only the call.** A tool loop needs a maximum number of steps, a maximum cost for the whole run, and a rule for the same tool being called twice with the same arguments. When a limit is reached, let it return what it has and say so.

**Use batch prices for work that can wait.** [Anthropic](https://platform.claude.com/docs/en/build-with-claude/batch-processing) and [OpenAI](https://developers.openai.com/api/docs/guides/batch) both offer half price for batches that complete within a day. Nightly tagging does not need an answer in two seconds.

### Reuse a result only if it is the same question

A stored answer costs nothing. It is safe when the key holds everything that shaped the answer: the input, the prompt version, the model, the settings, and the workspace. Leave out the prompt version, and an improvement never reaches old customers. Leave out the workspace, and one customer may see another's content.

A transcript, an embedding or a thumbnail is a good candidate, since the same file gives the same useful result. A creative suggestion is not. Somebody who presses "try again" is asking for a different one.

## Route by the work, and count the misses

Not every step needs the strongest model. Sorting, extraction and short rewrites are often fine with a small one. The usual pattern is to try the small model, check the result, and go to the large one if it fails. Whether that saves money depends on how often the first try is good enough.

Let the small model cost `s`, the check `c` and the large model `l`, and let `p` be the share of small results that pass. The average is `s + c + (1 - p) × l`. It beats always using the large model when `p` is greater than `(s + c) / l`. With invented prices of 1, 0.5 and 10:

| Small results that pass | Small first | Large only |
| --- | --- | --- |
| 70% | 4.5 | 10 |
| 40% | 7.5 | 10 |
| 10% | 10.5 | 10 |

The formula leaves out two things. When the first try fails, the user waits for both. And it trusts the check. If the check lets bad results through, the saving is paid by the people who have to correct them.

So a route needs an evaluation: a fixed set of real cases, with a definition of a good answer, that runs whenever a prompt or a model changes. Without one, "the cheaper model is just as good" is a feeling. Start with fifty cases that once went wrong.

## Retry in one place

Retries multiply. If the SDK tries three times, the job three times and the user twice, one failing call can become eighteen, and each may be charged. The general rules, with backoff and jitter, are in [Replacing Managed Background Jobs with a Self-Hosted Task Runner](/writing/self-hosted-task-runner-for-background-jobs#retries-that-end). With a paid API, the choice of layer matters more than the delay.

Retry in one layer and switch it off in the others, the SDK included. In the example above, the run does it, because the run is what knows the key, the count and the budget. Retry what can change by waiting, such as a rate limit or a timeout. A refused input will be refused again.

Limit how much runs at once, too, in three places: overall, to stay within the provider's rate, per customer, so that one large import does not block everybody, and per run, so that an agent cannot start forty things in parallel. The number of workers is the simplest of these limits. A queue in front of a fixed number of workers turns a flood into a wait.

That is also the reason to run this work in the background. Generation takes longer than people wait for a page, and a browser that gave up is a common source of duplicates. Save the run, answer at once, and show its state.

## When the budget or the provider is gone

A limit without a plan is an outage with a good reason. Decide in advance what the product does:

| Situation | Still works | Say to the user |
| --- | --- | --- |
| Provider is slow | Work is queued | It will take longer, and we will tell you |
| Provider is down | Editing, viewing, exporting what exists | Generation is paused |
| Budget is nearly used | Smaller models, shorter output | Nothing, unless quality changes |
| Budget is used | Everything that is already made | Which limit was reached, and who can raise it |

A second provider is worth having for text, if your evaluation covers both. It does not help with a run whose outcome is unknown. Sending the same work to another provider after a lost reply is a duplicate with a different logo.

Give customers their own limits before they need them. "The workspace has used its allowance" is a normal message. "Our account has no credit" is an embarrassing one, and it happens to everyone at the same moment.

## Measure what was finished

Cost per call, cost per token and cost per day are easy to chart, and they reward the wrong things. A shorter prompt lowers the cost per call. If it also doubles the number of drafts that people throw away, the product became more expensive.

Divide everything by results that somebody accepted:

```ts
type Spent = { costMicros: number; accepted: boolean }

/** What one accepted result really costs, including everything that was thrown away. */
export function costPerAccepted(runs: Spent[]): number | undefined {
  const accepted = runs.filter((run) => run.accepted).length
  const total = runs.reduce((sum, { costMicros }) => sum + costMicros, 0)
  return accepted > 0 ? total / accepted : undefined
}
```

An invented comparison, for a hundred requests each:

| | Cost per run | Accepted | Cost per accepted result |
| --- | --- | --- | --- |
| Version A | 0.10 | 80 | 0.125 |
| Version B, cheaper | 0.07 | 45 | 0.156 |

Version B looks 30 percent cheaper and is 24 percent more expensive. It also asks people to reject 55 results instead of 20, and their time is not in the table at all.

For this to work, a run needs one id that follows it through every model call, tool call and render, with the cost, the model, the prompt version and the outcome attached. Keep the money in your own database, as above, and use tracing to understand single cases. Traces may be sampled. A ledger may not.

Quality, speed, reliability and cost pull against each other, so write down which one gives way for each feature. A caption suggestion may be wrong now and then, and has to be fast. A narration that a customer publishes may take five minutes, and has to be right. "As good as possible and as cheap as possible" is not a decision.

## What the series adds up to

These twelve articles started with invoices and end with a ledger. The same few ideas came back in each of them:

- **Divide the bill by something that matters.** A total says that costs went up. A cost per clip, per customer or per accepted result says whether that was good news. The first article, [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs), begins there.
- **Remove work before moving it.** A [smaller query](/writing/reducing-database-and-api-payloads), an [image that is not built again](/writing/cost-efficient-ci-cd-pipelines) and an [event that is never sent](/writing/hidden-cost-of-observability-in-ai-saas) are cheaper than any server.
- **Put a number on every limit.** Memory for a [job runner](/writing/self-hosted-task-runner-for-background-jobs), [render workers](/writing/optimizing-video-rendering-infrastructure) for a peak, a share of files per [cleanup](/writing/storage-lifecycle-video-saas), money per run. A system without limits has them too. You only learn them at a bad moment.
- **Expect to do things twice.** Jobs, renders, deletions and paid calls are all repeated sooner or later, so each one needs a key, an owner and a safe second attempt.
- **Have a name for "we do not know".** A file waiting to be deleted, a run waiting for a person. An honest state in between is what keeps a small doubt from becoming a loss.
- **Count what you take over.** Leaving a supplier for your own [servers](/writing/leaving-kubernetes-for-dedicated-servers), [sign-in](/writing/self-hosted-authentication-with-better-auth) or [tools](/writing/build-vs-buy-replacing-saas-tools) moves work to you. Sometimes that is right. It is never free.

None of this needed unusual technology. It needed borders that hold, between services and between [the packages they share](/writing/shared-packages-type-safe-contracts-nestjs-monorepo). PostgreSQL, a queue, a few conditions in a `where` clause and a clear rule for what happens when nobody knows are enough for a surprising amount of it.

If I had to keep one sentence from all twelve, it would be this: know what one finished piece of work costs, including the attempts that failed. Everything else is a way to find that number, or a way to change it.

## What was tested

The workflow ran against PostgreSQL 19 and a simulated provider, and was type-checked in strict mode. The tests cover double submission, one key for two inputs, approvals that compete for the last part of a budget, a lost reply that had been charged, one that had not, a crash before and after the call, a lookup that keeps failing, a key that is too old, refusals, rate limits, unusable results, a cost above the ceiling, a slow worker that returns after another one took over, and several workers at once. After each scenario, the reservations matched the runs that were still open.

It was not run against a real provider. How keys, lookups and usage reports behave differs between them, and it is the first thing to check in yours.

## Checklist before launch

1. What is the most that one run can cost, and which line of code enforces it?
2. What happens when the button is pressed twice?
3. What happens when the reply is lost after the provider has charged?
4. Which single layer retries, and how often?
5. What does the customer see when the budget is used up?
6. Can we say what an accepted result cost last week?
7. Who gets the list of runs that need a person, and how old is the oldest one?

## References

- [PostgreSQL: transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [Stripe: idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [Anthropic: prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Anthropic: batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [OpenAI: structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [OpenAI: batch API](https://developers.openai.com/api/docs/guides/batch)
- [OWASP: unbounded consumption](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/)
