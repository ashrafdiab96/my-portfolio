---
title: Modernizing SaaS Infrastructure for Lower Operating Costs
summary: What we changed on an AI video platform, from services and servers to rendering, builds, tracing and storage, and what each change cost us in new responsibilities.
category: Engineering Practice
tags: Infrastructure, Cost optimization, SaaS, Architecture, Reliability
editorial: 2026-07-26
published: 2026-12-27
status: published
---

An AI video product is expensive in ways a normal web application is not. A customer uploads an hour of video. The system stores it, transcribes it, asks language models which parts are worth sharing, cuts them, renders them with captions and publishes the result. One click can start many minutes of work on several machines and with several suppliers.

At Minvo, the team spent much of 2026 changing how that work is run. We brought Python services into a TypeScript monorepo, moved the backend from managed Kubernetes to dedicated servers, replaced a hosted task service with our own runner, moved builds onto our own machines, and went through tracing, analytics, email and storage one by one.

This article is the map: how to find what costs money, what we changed, what each decision gave up, and in which order I would take it on. It opens a series, *Engineering for Cost-Efficient SaaS*. The other articles take one topic each and show the implementation, so this one stays with the decisions.

Two notes on what it is and is not.

**It was team work.** The infrastructure changes, meaning servers, rendering, the task runner, build machines, storage rules and suppliers, were led by colleagues. My own part was in the application: a large share of the service migration, the reorganisation of the backend into domain modules, the authentication move together with a colleague, social publishing, much of the in-house support platform, and the performance of the clips page. I say "I" only about those.

**There is no headline percentage.** A total saving is only honest if it compares complete bills for the same scope, before and after, adjusted for growth. I do not have such a comparison cleared for publication, and adding up improvements that were measured in different places would produce a number that means nothing. All figures below are invented examples, and marked as such.

## Where the money goes

The invoice tells you what you bought. It rarely tells you why. The useful step is to connect each line to the thing that makes it grow.

| Cost | Grows with | Easy to miss |
| --- | --- | --- |
| API and database | Customers and their activity | Capacity reserved and not used |
| Rendering | Minutes of video produced | Machines waiting between jobs |
| Background work | Jobs, multiplied by duration | Time spent waiting for another job |
| AI models | Tokens, multiplied by retries | Prompts that send everything, every time |
| Storage | Everything ever uploaded | Files that no page can reach |
| Tracing and analytics | Events, not customers | Automatic events nobody asked for |
| Builds | How often the team pushes | Rebuilding what has not changed |

The second column decides the kind of solution. A cost that follows customers is healthy, as long as the price covers it. A cost that follows the calendar, such as storage, grows even when the business does not. A cost that follows the team's own habits, such as builds and traces, can be cut without a customer ever noticing. Start there.

### Turn the bill into unit costs

A monthly total answers no question. "Rendering went up" may be good news. Divide each line by the thing that drives it:

```ts
type CostLine = { name: string; monthly: number; unit: string }

/** What one unit of work costs, per line, most expensive first. */
export function unitCosts(lines: CostLine[], units: Record<string, number>) {
  return lines
    .map(({ name, monthly, unit }) => {
      const count = units[unit]
      if (!count) throw new Error(`No count for "${unit}", needed by "${name}"`)
      return { name, unit, monthly, perUnit: monthly / count }
    })
    .sort((a, b) => b.monthly - a.monthly)
}
```

With invented numbers:

| Line | Monthly | Divided by | Per unit |
| --- | --- | --- | --- |
| Rendering | 3,000 | 60,000 clips | 0.05 per clip |
| Tracing | 900 | 60,000 clips | 0.015 per clip |
| Database | 600 | 2,000 customers | 0.30 per customer |

The second line is the interesting one. Watching the work costs almost a third as much as doing it. Nobody would have approved that, and nobody did. It happened one event at a time.

Keep the count next to the cost every month. After a change, the unit cost shows whether the change worked, even if the number of customers doubled in the meantime. The FinOps Foundation describes the same idea as [unit economics](https://www.finops.org/framework/capabilities/unit-economics/).

## Before and after

```flow
Before: many small services, and a different platform for each kind of work.
Client: Web application
Services: Several Python services | A TypeScript service
Platform: Managed Kubernetes
Work: Hosted task service | Render service
Around it: Hosted sign-in | Hosted support tool | Cloud builds
```

```flow
After: one codebase, a few processes, and capacity that is mostly fixed.
Client: Web application
Code: One monorepo | !Shared contracts
Base: API | Task workers | Render workers
Peaks: Overflow capacity, started when needed
Around it: Own sign-in | Own support platform | Own build machines
```

Both drawings are simplified, and they leave out details on purpose. The change they show is one of kind. Before, most costs followed use, and each platform added its own margin and its own limits. After, a large part is a fixed amount of capacity that we have to use well.

That is a trade. Fixed capacity is cheap when it is busy and wasteful when it is not. It also turns "the supplier will handle it" into "who is on call?".

## Fewer services, because the coupling was already there

Five Python services sat beside a TypeScript application and shared its data. The hosting was one cost. The larger one was time: rules written twice, types that stopped at the network, and features that needed several releases in order.

Bringing that behaviour into a NestJS monorepo removed the duplicate rules and gave the frontend and backend [one set of contracts](/writing/shared-packages-type-safe-contracts-nestjs-monorepo). It did not mean one process. Requests, background jobs and rendering still run separately, because they need different machines and fail in different ways.

What it cost was months of careful porting, and a period with two systems to maintain. Some old callers also keep their old addresses for longer than anyone would like. I describe the migration method in [Migrating Five Python Microservices into a NestJS Monorepo](/writing/migrating-python-microservices-to-nestjs).

For cost work, this step matters because of what it makes possible. With the behaviour in one place, you can change where it runs. Moving five services with five sets of habits to a new platform would have been five projects.

## From a cluster to servers we can explain

The backend ran on Google Kubernetes Engine. It moved to dedicated servers with Docker Compose, first staging and then production.

The reasoning was proportion. A cluster earns its complexity when many workloads have to be spread over changing machines. A main backend with a steady load uses little of that. On a dedicated server, the same money buys more memory and processor time, because it is rented by the month and nobody guarantees that more will appear on demand.

What we gave up is the part that matters at night. In a cluster, work moves away from a failed machine by itself. On servers, recovery is a procedure that somebody prepares, practises and carries out.

Whether this is a good deal depends on the workload, and for many teams it is not. [Leaving Kubernetes: When Dedicated Servers Make More Sense](/writing/leaving-kubernetes-for-dedicated-servers) has the comparison, a deployment you can run, and the cases in which I would stay.

## Background work: pay for memory, not for waiting

Much of a video product happens after the response has been sent. A hosted task service is a good start: queues, retries, schedules and a dashboard from the first day. We used one, and later replaced it with a runner on our own machines.

There were two reasons. The price follows run time, and media jobs run for a long time. And each job runs on a machine of a fixed size, so a job that sometimes needs more memory has to use a larger size every time, or fail now and then.

One pattern is worth checking whatever you use. If a parent job starts a child and waits for it, two machines may be reserved for one job's work. Running the steps in one job, with a retry for each step, removes the waiting. Some hosted services pause the parent for you, so look before you change anything.

On your own machines, the problem reverses. Nothing stops ten large jobs from starting together and taking the server down. The runner needs a budget, and memory is usually the right thing to budget: a machine short of processor time gets slow, while a machine short of memory kills processes. It also needs a rule for large jobs, or small ones will overtake them for ever.

That is the real price of leaving. You now maintain a small task platform, with atomic claims, enforced limits and recovery from a dead worker. If your jobs are short and few, the hosted service is cheaper by a wide margin once your own time is counted.

## Rendering: a base for the normal day, rented peaks for the rest

Rendering a clip is heavy, and demand is uneven. Capacity for the busiest hour stands idle for most of the week, and capacity for the average makes customers wait.

We split it. Machines that are always on handle normal demand. When the queue grows, additional cloud machines start, and they stop once it is empty. Three rules matter more than the tool that carries them out:

- **Look at the age of the oldest job as well as the number of jobs.** Three jobs do not look like a queue. If the first has waited for ten minutes, a customer is watching a progress bar.
- **Use different thresholds for starting and stopping.** With a single one, machines start and stop around it all day.
- **Set a maximum.** It is the difference between a slow afternoon and an invoice you have to explain.

These machines are good candidates for spot capacity. Google advertises [discounts of up to 91 percent](https://docs.cloud.google.com/compute/docs/instances/spot) for it, and may take the machine back at any time. That is acceptable only if losing a worker is already normal: another worker picks the job up, and a second render of the same clip replaces the first instead of adding another. Build that before you ask for the discount.

Before adding machines, look at the ones you have. A renderer that uses less than half the processor may simply be configured to. Raising its concurrency is a one-line change, but measure it with real projects of different shapes. Some are limited by the processor and get faster. Others are limited by decoding or by memory, and only become more likely to crash.

## Builds are infrastructure too

A cloud builder starts empty. It downloads the base image, restores a cache from somewhere, builds, and throws most of it away. We moved image builds onto a machine that stays, so its cache is still there at the next build. Frontend builds followed: the hosting provider now receives finished output and serves it.

The saving in money is only part of it. A shorter wait between merge and release makes smaller releases normal, and those are easier to undo.

The cost is a shared machine that needs care:

- Caches and old images grow until the disk is full.
- Builds compete with whatever else runs there, so keep them away from databases and production workers.
- A build machine holds access to production. GitHub advises that self-hosted runners should [almost never be used for public repositories](https://docs.github.com/en/actions/reference/security/secure-use), since a pull request could run code on them.
- If it is down, nobody can release. Keep a second way, and try it occasionally.

## Pay for the traces you read

Observability bills surprise people because they do not follow customers. They follow events, and events come from defaults.

Automatic capture in product analytics is a good example. It records every click, so that you can ask questions later. If the product already sends named events for the actions you care about, you may be paying to store the same click twice, once with a useful name and once without. We turned automatic capture off in the application after checking that no saved action depended on it.

Traces of AI work are similar. A single video can produce dozens of model calls, and each becomes part of a trace. You need a good sample to understand quality, and hardly ever all of them. Tools such as Langfuse can [sample whole traces](https://langfuse.com/docs/observability/features/sampling).

Three things should not be sampled away: errors, cost records, and anything needed for an audit. Count tokens and spending in your own database, where a change in sampling cannot touch them.

## Email: keep the choice, and know when to use it

Sign-in codes are the least visible critical path in a product. If email stops, nobody new gets in. Depending on one supplier is therefore a reliability question before it is a cost question.

We put sending behind one function, so that the provider is a setting. That makes the price negotiable. It also makes a fallback possible, and a fallback needs a rule:

```ts
type Outcome =
  | { status: 'accepted' }
  | { status: 'refused'; reason: 'capacity' | 'message' }
  | { status: 'unknown' }
type Provider = { name: string; send(email: Email): Promise<Outcome> }

export async function sendEmail(email: Email, primary: Provider, fallback: Provider) {
  const first = await primary.send(email)
  if (first.status === 'accepted') return primary.name

  // Only a clear "not now" goes to the second provider. A bad address is bad
  // everywhere, and an unknown result may already be in someone's inbox.
  const canSwitch = first.status === 'refused' && first.reason === 'capacity'
  if (!canSwitch) throw new Error(`Email ${email.id} was not sent: ${JSON.stringify(first)}`)

  const second = await fallback.send(email)
  if (second.status === 'accepted') return fallback.name
  throw new Error(`Both providers failed for email ${email.id}: ${JSON.stringify(second)}`)
}
```

Cheap email has its own work attached. Domain records, bounces, complaints and suppression lists become yours, and [sending quotas](https://docs.aws.amazon.com/ses/latest/dg/quotas.html) apply to the whole account. If campaigns and sign-in codes share one quota, a large campaign can lock customers out. Keep a reserve, or separate them. And test the fallback now and then, because an account that is never used is also never checked.

## Storage needs an end date

Storage is the quietest cost. Nothing breaks, nobody complains, and it never goes down. In a video product, the source files are much larger than the clips made from them, and are rarely opened again once the clips exist.

A retention rule is a product decision before it is a script. Which files can be made again? What did the customer expect to keep? Is something scheduled that still needs the file? Will people be told before their files go? Our own rule changed more than once, and I would expect the same for any team. So begin with a report of what would be deleted, and look through it.

The deletion itself crosses two systems, a database and a file store, and no transaction covers both. Delete the file first and record it second, so that a crash in between leads to another attempt and never to a file that nobody remembers. Treat a file that is already gone as done, or the same row comes back every night.

Watch the result as well as the exit code. A cleanup that catches its own errors can report success every night while deleting nothing.

## Two services we took back

### Sign-in

A colleague and I replaced a hosted identity provider with sessions in our own database, built on Better Auth. Both systems worked side by side for a while, and existing accounts were linked when people signed in.

It gave us one source of truth for users, inside the code that needed it. It also moved the most sensitive part of the product onto our side. I would not recommend it as a way to save money. A sign-in provider is cheap compared with one serious mistake.

### Support

We also built our own support platform, with a messenger in the product, an inbox for agents and a help centre. I worked on much of it.

A subscription is easy to count, but it was not the strongest argument. Many support conversations start with finding out what happened. A separate tool cannot see a failed export or a plan limit, and our own can show them beside the message. Building gave us context that we could not buy.

The honest accounting includes the months it took and the maintenance that never ends. Build when the tool has to know your product. Buy when it only has to work.

## Fast pages are cheaper pages

The clips page had become slow for customers with many clips. Looking into it, I found that most of the time went into moving data that nobody was using.

- The list returned the complete saved settings of every clip, when it needed a title and a status.
- A join with the analytics history repeated those settings for each row.
- Every card asked the server for its own details, and could load the same waveform as its neighbour.

I separated the light list from the heavy details, shared what the cards had in common, and loaded the rest when it was needed. No infrastructure was added. The usual answer to a slow page is a larger database or a cache, and both would have hidden the problem and charged rent for it. Ask what the page is moving before you ask what it runs on.

## What self-hosting added to our list

Every service we took back came with work that its supplier had been doing. This is the part to read twice.

| We stopped paying for | We now have to |
| --- | --- |
| A managed cluster | Patch servers, watch disks, practise recovery |
| A task service | Maintain queues, retries, limits and a way to see them |
| Cloud builds | Clean caches, protect the build machine |
| Hosted traces | Update and back up another database |
| Hosted sign-in | Own every security decision in it |
| A support tool | Answer when it is the thing that is broken |

Two risks deserve their own line. The first is concentration. A few machines that do everything fail together, and one full disk can stop things that seem unrelated. Databases should share as little as possible with work whose size you cannot predict. The second is knowledge. If one engineer understands all of it, the saving depends on that person's holidays. Written procedures, tried by somebody else, are part of the cost.

### The total cost of owning it

Put hours on that list before you decide. This example is invented, for one service that costs 1,000 a month as a managed product:

| Per month | Managed | Self-hosted |
| --- | --- | --- |
| Invoice or share of a server | 1,000 | 150 |
| Updates, checks and clean-up, 4 hours at 60 | 0 | 240 |
| Incidents, averaged over a year | 30 | 120 |
| Building and moving it, 80 hours spread over two years | 0 | 200 |
| **Total** | **1,030** | **710** |

The invoice fell by 85 percent, and the cost by about 31. Both numbers are true, and only the second one describes the decision. If the service cost 400 a month, the same work would lose money.

Two lines are the ones people argue about, so write them down. Building it is a real cost even when nobody sends a bill for it. The hours also come from the same engineers who would otherwise work on the product. If the saving is small, that alone is a reason to stay. So is low volume, or a service nobody on the team could repair at night.

## What changed for the business

I can describe the direction without a number. More of the spending is now a fixed amount that we know in advance, and less of it rises with each video. Limits that used to belong to suppliers, such as the size of a job, are now our own choice. In return, the team carries more operational work than before, and has to keep choosing to do it.

## The order I would take

1. **Measure unit costs.** One afternoon with a spreadsheet is enough to start.
2. **Turn off what nobody uses.** Automatic events, full tracing, forgotten environments. It carries almost no risk.
3. **Fix waste in the product.** Heavy queries, repeated downloads, jobs that wait for other jobs.
4. **Agree on retention.** It takes longest to decide and is hard to undo, so start the conversation early.
5. **Make work safe to lose.** Atomic claims, repeatable jobs. This is what makes cheap capacity usable.
6. **Consolidate the code,** if the services are coupled anyway.
7. **Only then move platforms,** staging first, with the way back open.

The large move is the one everybody wants to talk about, and it is easy to start with. The first three steps are quicker, can be undone, and make the seventh smaller. They may even make it unnecessary.

If I could change one thing in how such a year is planned, it would be to record the starting point: complete bills, volumes and unit costs for a few months before the first change. It takes little effort at the time, and it cannot be reconstructed with confidence later. It is also the reason this article has no percentage in its title.

## Checks before each step

- What does one unit cost today, and what do we expect afterwards?
- Which part of the supplier's work will become ours, and whose name is beside it?
- What happens when this machine, job or provider is gone for an hour?
- How do we go back, and until when is that possible?
- Which number tells us in a month that it worked?

The two functions were written for this article. They were type-checked in strict mode and tested with invented data, including a missing unit count, a refused address, a provider without capacity, and an email whose result is unknown.

## References

- [FinOps Foundation: unit economics](https://www.finops.org/framework/capabilities/unit-economics/)
- [Google Cloud: Spot VMs](https://docs.cloud.google.com/compute/docs/instances/spot)
- [GitHub: secure use of Actions](https://docs.github.com/en/actions/reference/security/secure-use)
- [Langfuse: sampling](https://langfuse.com/docs/observability/features/sampling)
- [PostHog: autocapture](https://posthog.com/docs/product-analytics/autocapture)
- [Amazon SES: service quotas](https://docs.aws.amazon.com/ses/latest/dg/quotas.html)
- [Google SRE book: eliminating toil](https://sre.google/sre-book/eliminating-toil/)
