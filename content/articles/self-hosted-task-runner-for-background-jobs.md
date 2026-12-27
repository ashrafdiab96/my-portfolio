---
title: Replacing Managed Background Jobs with a Self-Hosted Task Runner
summary: How to run long jobs from a PostgreSQL table with safe claims, bounded retries and memory-aware workers, and which guarantees you still will not have.
category: Architecture
tags: TypeScript, PostgreSQL, Infrastructure, Reliability, Cost optimization
editorial: 2026-09-06
published: 2026-12-27
status: published
---

A background job starts as a detail. Somebody clicks a button, the response goes out, and the slow part happens later. In a video product the slow part is most of the product: downloading, transcribing, analysing, cutting, rendering, publishing. After a while the system that runs those jobs is one of the larger things you pay for, and one of the few that can stop everything else.

At Minvo we started with a hosted task service, and later replaced it with a runner of our own that keeps its jobs in PostgreSQL. Colleagues designed and built that runner. My side of it is the other one: I write services and tasks that run on it. This article is about the engineering such a runner needs, and about the parts that look finished long before they are.

All code here was written for this article. It is small enough to read in one sitting, it is tested, and it is not Minvo's code. Nor is it a library. The section on [what this design does not promise](#what-this-design-does-not-promise) matters as much as the code.

## Why the bill grows

Hosted task services usually charge for the time a job runs, multiplied by the size of the machine it runs on. [Trigger.dev's pricing](https://trigger.dev/pricing), to take a public example, has a price per second for each machine size and a small charge per run. That is a fair model, and for short jobs the total is close to nothing.

Long media jobs meet it at its most expensive point, for three reasons.

- **Duration.** A job that converts video keeps a processor busy for minutes. The price is per second, so the invoice follows the amount of video and not the number of customers.
- **Machine size.** You choose a size per task. If one input in fifty needs four times the memory, either all fifty run on the large machine or that one fails.
- **Waiting.** A job that waits for an external service, or for another job, may be charged for doing nothing. Some platforms suspend a waiting job and stop charging. Read how yours does it before you count this as a cost.

There is a cost beside the invoice as well. The limits on run time, memory and parallel jobs belong to the supplier, and the shape of your work starts to follow them.

None of this makes a hosted service a mistake. It gives you queues, retries, schedules, logs and a dashboard on the first day, and it has already met the failures described below. What changes is the proportion. When the machines cost little compared with the service around them, and the work is steady enough to fill machines you rent by the month, it is worth calculating both ways. The wider picture, with every other line of the invoice, is in [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs).

### The options in between

"Managed or self-hosted" is really four choices.

| Option | You run | Good when |
| --- | --- | --- |
| Hosted service | Nothing | Jobs are short, irregular or few |
| Self-hosted version of the same product | Its servers and workers | You like the programming model, and only the hosting is the problem |
| Queue library on a database or Redis | Workers | You want tested claiming and retries, and your own machines |
| Own runner on a table | All of it | Your scheduling needs are unusual, and you accept owning them |

The second option deserves a real look, together with its small print. Trigger.dev can be self-hosted, for example, but [its documentation](https://trigger.dev/docs/self-hosting/overview) lists features, such as checkpoints, that only the cloud version has.

The third is the right answer for most teams. [pg-boss](https://github.com/timgit/pg-boss) and [Graphile Worker](https://worker.graphile.org/) are mature queues on PostgreSQL for Node.js, and [BullMQ](https://docs.bullmq.io/) is one on Redis. Choose your own runner only when you can name what they lack. For us the interesting part was running jobs of very different sizes side by side on the same machine.

Even if you never build one, it helps to know what is inside. Every queue has to answer the same questions, and the answers show up in how your jobs behave.

## Jobs as rows

```flow
The database decides who runs what. Workers only ask.
Create: API | Schedule | Another job
Store: Jobs table | !One row per job
Claim: Primary workers | Overflow workers, only for jobs left waiting
Guard: !Memory budget | !Lease renewed
Run: One child process per job
Record: Done | Retry later | Failed | Cancelled
```

A PostgreSQL table is a good queue at moderate volume. The deciding advantage is not speed. A job can be created in the same transaction as the data it is about. With a separate queue, there is always a moment in which the order is saved and the job is not, or the other way round. With one database, both exist or neither does.

```sql
create table jobs (
  id            bigint generated always as identity primary key,
  task          text not null,
  payload       jsonb not null,
  status        text not null default 'queued'
                check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  memory_mb     int not null check (memory_mb > 0),
  attempts      int not null default 0,
  max_attempts  int not null default 3 check (max_attempts > 0),
  run_at        timestamptz not null default now(),
  -- Set while a worker holds the job. claim_id is new for every claim.
  claim_id      uuid,
  lease_until   timestamptz,
  cancel_requested boolean not null default false,
  progress      jsonb,
  dedupe_key    text unique,
  last_error    text,
  check ((status = 'running') = (claim_id is not null and lease_until is not null))
);

create index jobs_due on jobs (run_at, id) where status = 'queued';
create index jobs_leased on jobs (lease_until) where status = 'running';
```

The status column is a small state machine, and it helps to write down who may move a job from where:

| From | To | Who and why |
| --- | --- | --- |
| `queued` | `running` | A worker claims it |
| `running` | `done`, `failed` | The worker that holds it |
| `running` | `queued` | A retry, a shutdown or an expired lease |
| `queued`, `running` | `cancelled` | A person or another job asks |

`done`, `failed` and `cancelled` are final. The last check constraint says that a job is running exactly when somebody holds it, so a bug in the code cannot leave a running job without an owner.

The two partial indexes contain only open jobs. That keeps claiming fast when the table holds a million finished rows, although you should still remove or archive those.

Creating a job is one insert:

```ts
/** Returns the id, or undefined if a job with this key already exists.
 *  Pass the client of an open transaction to save the job with your own data. */
export async function enqueue(db: Db, job: NewJob): Promise<string | undefined> {
  const { rows } = await db.query<{ id: string }>(
    `insert into jobs (task, payload, memory_mb, max_attempts, run_at, dedupe_key)
     values ($1, $2, $3, $4, coalesce($5, now()), $6)
     on conflict (dedupe_key) do nothing
     returning id`,
    [job.task, JSON.stringify(job.payload), job.memoryMb, job.maxAttempts ?? 3, job.runAt, job.dedupeKey],
  )
  return rows[0]?.id
}
```

`dedupeKey` protects against creating the same job twice, for example when a customer clicks twice or a webhook is delivered again. It works for as long as the old row exists. If you delete finished jobs after a week, the protection lasts a week.

## Claiming a job exactly once

The mistake is easy to make and hard to notice. Read the oldest queued row, then mark it as running. Between those two statements, every other worker can read the same row. In a test for this article, twenty connections doing this to 200 jobs made almost 1,400 claims. With one worker on a laptop, the same code looks perfect.

Reading and marking have to be one statement:

```ts
export type Capacity = { freeMb: number; totalMb: number; minAgeSeconds: number }

export async function claim(db: Db, { freeMb, totalMb, minAgeSeconds }: Capacity) {
  const { rows } = await db.query<Job>(
    `with next as materialized (
       select id from jobs
       where status = 'queued'
         and run_at <= now() - make_interval(secs => $4)
         and memory_mb <= $2
         -- A large job that has waited ten minutes stops being overtaken.
         and not exists (
           select from jobs big
           where big.status = 'queued'
             and big.run_at <= now() - interval '10 minutes'
             and big.memory_mb > $2 and big.memory_mb <= $3
             and (big.run_at, big.id) < (jobs.run_at, jobs.id)
         )
       order by run_at, id
       limit 1
       for update skip locked
     )
     update jobs
     set status = 'running', attempts = attempts + 1, claim_id = $1,
         lease_until = now() + make_interval(secs => $5)
     from next
     where jobs.id = next.id
     returning jobs.id, task, payload, memory_mb, attempts, max_attempts, claim_id`,
    [randomUUID(), freeMb, totalMb, minAgeSeconds, LEASE_SECONDS],
  )
  return rows[0]
}
```

`for update` locks the chosen row. `skip locked` makes other workers pass over a locked row and take the next one, instead of standing in line for it. PostgreSQL's documentation says that this gives an inconsistent view of the data and is unsuitable for general work, and names [queue-like tables](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE) as the use it is good for. The lock ends with the statement. No transaction stays open while a job runs, which matters when jobs take twenty minutes.

With this version, thirty connections claimed 1,500 jobs, and each job was claimed once.

### A lease, and proof of who holds it

"Claimed once" is only half of the problem. The worker may then disappear: the machine restarts, the process is killed for using too much memory, the network goes away. The row still says `running`, and will say so for ever.

So a claim is a loan. It has an end, and a living worker keeps extending it:

```ts
/** Extends the lease. "lost" means that another worker may have the job by now. */
export async function renew(db: Db, job: Job): Promise<'held' | 'cancel' | 'lost'> {
  const { rows } = await db.query<{ cancel_requested: boolean }>(
    `update jobs set lease_until = now() + make_interval(secs => $3)
     where id = $1 and claim_id = $2 and lease_until > now()
     returning cancel_requested`,
    [job.id, job.claim_id, LEASE_SECONDS],
  )
  if (!rows[0]) return 'lost'
  return rows[0].cancel_requested ? 'cancel' : 'held'
}
```

A job whose lease has run out goes back to the queue. Any worker can do this, so there is no separate watchdog that could itself be the thing that died:

```ts
/** Jobs whose worker stopped renewing. Any worker may run this, at any time. */
export async function recoverExpired(db: Db) {
  const { rows } = await db.query<{ id: string; status: string }>(
    `update jobs
     set status = case
           when cancel_requested then 'cancelled'
           when attempts < max_attempts then 'queued'
           else 'failed' end,
         last_error = 'The worker stopped responding', claim_id = null, lease_until = null
     where status = 'running' and lease_until < now()
     returning id, status`,
  )
  return rows
}
```

The attempt was counted at the time of the claim, not at the end. A job that kills its worker every time therefore runs out of attempts. If you count only failures that are reported, that job circulates for ever and takes a machine down on each round.

Now the uncomfortable case. A worker is not dead but slow: the machine was frozen for two minutes, and then it continues. Meanwhile the lease has expired and another worker has the job. Both are about to write a result. This is what `claim_id` is for. It is new for every claim, and every write asks for it:

```ts
/** Ends this claim. False if the claim was no longer ours, and nothing changed. */
export async function settle(db: Db, job: Job, outcome: Outcome): Promise<boolean> {
  const retry = outcome.status === 'queued' ? outcome : undefined
  const { rowCount } = await db.query(
    `update jobs
     set status = case when $3 = 'queued' and cancel_requested then 'cancelled' else $3 end,
         last_error = $4, claim_id = null, lease_until = null,
         run_at = case when $3 = 'queued' then now() + make_interval(secs => $5) else run_at end,
         attempts = attempts - $6
     where id = $1 and claim_id = $2`,
    [job.id, job.claim_id, outcome.status, outcome.error, retry?.delaySeconds ?? 0, retry?.refund ? 1 : 0],
  )
  return rowCount === 1
}
```

The late worker gets `false`, and its result changes nothing. Note what this does not do. It protects the row. It cannot take back an email that the slow worker has already sent.

## Retries that end

A retry is right when the cause may be gone next time, and wrong when it will not be. A supplier that is briefly unavailable, yes. A file that does not exist, no. The task knows the difference, so it has to say so. In the code below, a task throws `PermanentError` when trying again cannot help.

For everything else, wait longer each time, and not for the same time as everybody else:

```ts
/** Doubles from 10 seconds to at most 15 minutes, then picks a point in the upper half. */
export function backoffSeconds(attempt: number, random = Math.random) {
  const ceiling = Math.min(10 * 2 ** (attempt - 1), 900)
  return ceiling / 2 + (ceiling / 2) * random()
}
```

The random part is not decoration. If a supplier fails for a minute, hundreds of jobs fail in the same second. Without it, they all come back in the same second too. Amazon's engineers describe the effect in [Timeouts, retries and backoff with jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter).

Watch for retries inside retries. An HTTP client that tries three times, inside a step that tries three times, inside a job that tries three times, sends 27 requests to a supplier that is already in trouble. Choose one level for each kind of failure.

## Workers that know how much they can carry

The usual setting for a worker is a number of parallel jobs. It fits when all jobs are alike. When one job is a small API call and the next holds a video in memory, any number is wrong: too low for the first kind, too high for the second.

Memory is a better unit, because it is what fails hard. A processor that is asked for too much gets slow. A machine without memory kills something. In this design, every task states what it needs, every worker has a budget, and the claim query takes only what fits in what is left.

This creates a problem that a simple counter does not have. Suppose 800 MB are needed, and 500 are free. Small jobs keep arriving and keep fitting, and the large job waits all day. The `not exists` part of the claim deals with that. Once a large job has waited ten minutes, smaller jobs that came after it stay in the queue until there is room for it. A job that is larger than the whole machine blocks nobody here, and it also never runs here. Reject such a job when it is created, or make sure that a larger worker exists.

Be clear about what the number is. `memory_mb` is a promise by the person who wrote the task, not a limit that something enforces. The worker passes it to Node.js as the heap size, which stops a runaway JavaScript heap. Buffers, and other programs such as FFmpeg, are outside the heap. If you need a real limit, the operating system has to set it, for example through the memory limit of a container. Measure the peak of real jobs and leave a margin.

### One process per job

Each job runs in a child process of its own. A crash, a leak or an endless loop then ends one job and not its neighbours. Starting Node.js takes a moment for each job, which matters for jobs that last milliseconds and not for these.

```ts
private start(job: Job) {
  // detached: the child leads its own process group, so FFmpeg and anything
  // else it starts can be killed with it.
  const child = fork(this.options.childFile, {
    detached: true,
    execArgv: [`--max-old-space-size=${job.memory_mb}`],
  })
  const run: Running = { job, child, renewedAt: performance.now(), ended: Promise.resolve() }
  this.running.set(job.id, run)
  run.ended = this.finish(run)
    .catch((error) => console.error('Could not save the result; the lease will expire', job.id, error))
    .finally(() => this.running.delete(job.id))
  child.send(job)
}
```

`finish`, not shown, waits for the child's message or its exit, applies the time limit, kills what is left of the group, and saves the outcome.

`detached` has a slightly misleading name. On Linux and macOS it makes the child the leader of a [new process group](https://nodejs.org/api/child_process.html#optionsdetached), and a negative process id sends a signal to the whole group. Without it, killing a job that had started FFmpeg leaves FFmpeg running, still using the memory that the worker now believes is free.

It has a price: if the worker is killed, a child in its own group carries on without it. The `disconnect` line in the child takes care of that.

```ts
import type { Job } from './queue.js'
import type { Message } from './worker.js'
import { tasks } from './tasks.js'

/** Throw this when trying again cannot help. */
export class PermanentError extends Error {}

const send = (message: Message) => new Promise((resolve) => process.send?.(message, resolve))

// The worker is gone. Take the whole process group down, so nothing outlives it.
process.once('disconnect', () => process.kill(-process.pid, 'SIGKILL'))

process.once('message', async (job: Job) => {
  try {
    const task = tasks[job.task]
    if (!task) throw new PermanentError(`No task called "${job.task}"`)
    await task(job.payload, {
      jobId: job.id,
      progress: (value) => void send({ type: 'progress', value }),
    })
    await send({ type: 'done' })
  } catch (error) {
    await send({ type: 'failed', error: String(error), retryable: !(error instanceof PermanentError) })
  }
  process.exit()
})
```

An earlier version of this example had no `disconnect` line and passed every other test. Only killing the worker itself showed the gap.

### Primary and overflow workers

`minAgeSeconds` is a small parameter that saves a scheduler. Primary workers use 0. Overflow workers, on machines that cost more or can disappear, use for example 30, and so they see only jobs that nobody else picked up in half a minute. When the primary machines keep up, the overflow finds nothing to do. No component has to know how many machines there are.

When to start and stop such machines is a subject of its own. I leave it to [Optimizing Video Rendering Infrastructure at Scale](/writing/optimizing-video-rendering-infrastructure#when-to-add-a-machine).

### Backpressure

A queue that only grows is not a queue. It is a list of customers who are waiting. The memory budget protects the machines, and it does nothing about the list. Decide what happens before it gets long. Limit how many open jobs one customer may have, so that one large import does not hold up everybody else. Refuse or delay optional work when the oldest job is older than a limit. And tell the person who is waiting how long it will take.

## Timeouts, cancellation and shutdown

All three end a job early, and all three need a different result: a timeout is a failure and may be retried, a cancellation is final, and a shutdown is not the job's fault.

```ts
private outcome({ job, stopping }: Running, result: Message): Outcome {
  if (result.type === 'done') return { status: 'done' }
  if (stopping === 'cancelled') return { status: 'cancelled' }
  if (stopping === 'shutdown') return HANDED_BACK
  const error = stopping === 'timeout' ? 'Timed out' : result.type === 'failed' ? result.error : ''
  const retryable = result.type === 'failed' && result.retryable
  if (!retryable || job.attempts >= job.max_attempts) return { status: 'failed', error }
  return { status: 'queued', delaySeconds: backoffSeconds(job.attempts), error }
}
```

`HANDED_BACK` puts the job back in the queue and returns the attempt. If shutdowns cost an attempt, a busy day of releases would fail jobs that never did anything wrong.

Cancellation cannot be immediate. The person who cancels talks to the database, and the job runs elsewhere. So the request is written down, and the worker reads it the next time it renews the lease:

```ts
private renewAll() {
  for (const run of this.running.values()) {
    // No answer from the database for most of a lease. Stop before it runs out,
    // because another worker may start the same job then.
    const silentMs = performance.now() - run.renewedAt
    if (silentMs > LEASE_SECONDS * 1000 * 0.7) this.kill(run, 'lost')

    const askedAt = performance.now()
    renew(this.db, run.job).then(
      (answer) => {
        if (answer === 'held') run.renewedAt = askedAt
        else this.kill(run, answer === 'cancel' ? 'cancelled' : 'lost')
      },
      (error) => console.error('Could not renew', run.job.id, error),
    )
  }
}
```

With a lease of 60 seconds renewed every 15, a cancelled job ends within about 15 seconds. The first lines of the loop handle the opposite case. If the database has not answered for most of a lease, the worker cannot know whether it still holds the job, so it stops the job while it is still certain that nobody else has it. Losing some work is better than doing it twice at the same time.

Shutdown happens at every release, so it deserves the same care:

```ts
/** Takes no new work, waits, then hands back whatever is still running. */
async stop(graceMs: number) {
  this.stopped.abort()
  const all = Promise.all([...this.running.values()].map(({ ended }) => ended))
  await Promise.race([all, sleep(graceMs)])
  for (const run of this.running.values()) this.kill(run, 'shutdown')
  await all
}
```

Call it when the process receives `SIGTERM`. Then check that the platform waits long enough. Docker Compose sends `SIGKILL` [after ten seconds](https://docs.docker.com/reference/compose-file/services/#stop_grace_period) unless `stop_grace_period` says otherwise, and that is shorter than any useful grace period for long jobs. If the longest job runs for an hour, do not wait for it. Hand it back, or let the old worker finish without taking new jobs while the new one starts.

## Scheduled jobs

Scheduling needs no elected leader. Every worker may try to create the job, and the unique key lets one succeed:

```ts
/** Every worker may call this as often as it likes. The key allows one job per slot. */
export function enqueueScheduled(db: Pool, name: string, everyMinutes: number, job: NewJob, now = Date.now()) {
  const slotMs = everyMinutes * 60_000
  const slot = new Date(Math.floor(now / slotMs) * slotMs)
  return enqueue(db, { ...job, dedupeKey: `${name}:${slot.toISOString()}` })
}
```

Twenty calls at the same time create one job. The function works in fixed steps of UTC. "Every day at nine in Cairo" needs a library that knows time zones and clock changes, with the same kind of key.

Decide what happens to a slot that nobody saw, because all workers were down. This version skips it. That is right for a job that refreshes something, and wrong for one that sends invoices.

## Making a second run harmless

Every queue that recovers from crashes will sometimes run a job twice. If a worker does its work and dies before saving that fact, nobody can tell this from a worker that died before starting. The tests for this article include that case: the side effect happens twice, although every row is correct.

So the task has to be safe to repeat. Three ways cover most cases.

- **Write to a place derived from the job.** A file named after the job id is replaced by the second run, not duplicated.
- **Save the result with a unique key** in your own database. The second insert does nothing.
- **Give the supplier a key.** Many payment and messaging services accept an idempotency key and ignore repeats. Use the id of the job, and not a random value made during the run.

Some suppliers offer none of this. Then you choose which mistake you prefer. Save "about to send" before sending, and a crash may mean that nothing is sent. Save "sent" afterwards, and a crash may mean that it is sent twice. For a publication on a customer's channel I would choose the first, and ask a person to look at the uncertain ones.

Long jobs with several steps should also store which steps are done. A retry of a job that failed while uploading should not transcribe the video again.

## Seeing what happens

A hosted service comes with a dashboard. Here, the table is the dashboard, and one query answers the most important question:

```sql
select task,
       count(*) as waiting,
       extract(epoch from now() - min(run_at))::int as oldest_seconds,
       sum(memory_mb) as memory_mb
from jobs
where status = 'queued' and run_at <= now()
group by task
order by oldest_seconds desc;
```

Alert on the age of the oldest job, not on the length of the queue. A thousand jobs of one second are fine, and three jobs that have waited for an hour are not. After that, I would want to see:

- jobs that ended as `failed`, per task, with the last error
- expired leases, because each of them is a worker that vanished
- peak memory of a job compared with what it promised
- run time per task, to notice the day it doubles

Progress is written to the same row, and the interface can poll it. Save it at most every second or so. Each update leaves an old version of the row behind, which PostgreSQL has to [clean up](https://www.postgresql.org/docs/current/routine-vacuuming.html).

Put the job id into every log line, including those of the child process.

## What this design does not promise

The code above is an illustration. Before anyone uses something like it, these limits should be understood:

- **It runs jobs at least once, not exactly once.** The claim is exclusive and the effects are not. This cannot be fixed in the queue.
- **A lease assumes that a stuck worker notices.** A process that is frozen past its lease wakes up without knowing it. `claim_id` stops its write to the job, but nothing stops its next call to a supplier in the moment before it finds out.
- **The database is a single point.** If it is down, no job starts, and running jobs stop within a lease. If you need the queue to survive the database, do not put it there.
- **Order is not guaranteed.** Two jobs run in whatever order they finish. If B must follow A, let A create B.
- **Polling has a floor and a ceiling.** Jobs start up to one interval late, and every worker asks all the time. That is fine for thousands of jobs an hour. For thousands a second, measure first, and expect to want something else.
- **There is no fairness between customers,** and no priorities. Both are possible, and both make the claim query harder to reason about.
- **Tasks are trusted.** A child process protects against crashes. It is no security boundary for code you did not write.

## Moving without losing jobs

The runner is the smaller half of the project. The other half is the move, while customers continue to use the product.

1. **Separate the task from the platform.** Give every task a plain function that receives its input and a small context. The hosted service and the new runner can then call the same code. This step is useful even if you stop there.
2. **List what the old platform did for you.** Retries, timeouts, limits on parallel runs, delayed jobs, schedules, unique keys. Each is configured somewhere, and some are defaults that nobody remembers choosing.
3. **Move one harmless task first.** Something short, repeatable and visible, so that failure is boring.
4. **Give each task one switch, at the place where it is created.** Decide there which system gets the job, and never both. Jobs already in the old system finish in the old system.
5. **Treat delayed and scheduled jobs separately.** They already exist in the old system, sometimes weeks ahead. Cancel them there first, confirm that, and only then create them in the new one. In the other order, both systems will run them.
6. **Keep the way back open** until every schedule has run at least once in the new system. A daily job needs a day, and a monthly one needs you to test it on purpose.
7. **Look at failed jobs by hand for the first weeks.** This is where the missing item from step 2 appears.

If a parent job starts children and waits for them, reconsider that before moving it. On your own workers, a waiting parent occupies its memory the whole time. Enough of them can fill the budget, so that no child can ever start. Combining the steps into one job, with each finished step recorded, avoids both the waste and the deadlock.

Releases need one more habit. For a while, old and new workers run side by side, and jobs created yesterday are read by today's code. Add fields to a payload as optional, and remove old ones a release later. A payload is a contract between two programs, and [Designing Shared Packages and Type-Safe Contracts in a NestJS Monorepo](/writing/shared-packages-type-safe-contracts-nestjs-monorepo) describes how to keep such contracts in one place.

## When to keep the managed service

I would stay with a hosted service, or go back to one, if:

- the monthly invoice is less than a day or two of engineering time
- jobs are irregular, with long quiet periods and sudden peaks that rented machines would have to be sized for
- nobody is available to respond when jobs stop at night
- the team depends on features such as long waits, replays or a dashboard that support staff use, and would have to rebuild them

And I would choose a dedicated queue or a workflow engine over a table if you need very high rates, delivery to many kinds of consumers, or processes that last for weeks and have many branches.

The saving is real only if you count everything. The runner needs machines, monitoring, updates and someone who understands the claim query a year from now. What you gain besides money is control over the shape of the work: jobs as large as the machine allows, and scheduling that fits them. For long media jobs, that was a good exchange. For a product that sends a few hundred emails a day, it would be a hobby.

## What was tested

The queue and the worker were run on PostgreSQL 19 and Node.js 24 on Linux, with the lease shortened so that the tests finish quickly. The tests cover claiming with thirty connections and the unsafe version for comparison, the memory budget and the waiting large job, duplicate keys and rolled-back transactions, expired leases, late writes by an old worker, retries and permanent failures, a crash and a heap overflow, timeout and cancellation with a subprocess, shutdown and continuation by another worker, a killed worker, and a database that stops answering.

They do not cover a long period under load, a database that fails over to a replica, or Windows, where process groups work differently. Those would be the next tests before production.

## References

- [PostgreSQL: SELECT, the locking clause and SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)
- [PostgreSQL: partial indexes](https://www.postgresql.org/docs/current/indexes-partial.html)
- [PostgreSQL: routine vacuuming](https://www.postgresql.org/docs/current/routine-vacuuming.html)
- [Node.js: child processes](https://nodejs.org/api/child_process.html)
- [Amazon Builders' Library: timeouts, retries and backoff with jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter)
- [Docker Compose: stop_grace_period](https://docs.docker.com/reference/compose-file/services/#stop_grace_period)
- [Trigger.dev: pricing](https://trigger.dev/pricing) and [self-hosting](https://trigger.dev/docs/self-hosting/overview)
- [pg-boss](https://github.com/timgit/pg-boss), [Graphile Worker](https://worker.graphile.org/) and [BullMQ](https://docs.bullmq.io/)
