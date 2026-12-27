---
title: The Hidden Cost of Observability in AI-Powered SaaS
summary: Watching an AI product can cost a surprising share of running it. How to decide what to record, sample without losing the failures, and keep private data out of traces.
category: AI Engineering
tags: Observability, Cost optimization, OpenTelemetry, LLM, SaaS
editorial: 2026-11-01
published: 2026-12-27
status: published
---

A normal web request leaves a small trail: one log line, perhaps a trace with a few database calls. An AI job leaves a large one. A long video is split into parts, each part is sent to a model, the results are refined with more calls, some calls are retried, and every step carries a prompt and an answer that can be longer than the rest of the trace together.

All of that is useful on the day something goes wrong. It is also stored on all the other days, and most of it is never opened.

Observability grows in three directions at once: with traffic, with the number of steps in your code, and with your curiosity. This article is about keeping it useful and affordable: which kinds of data you are really collecting, where the volume comes from, how to sample without losing failures, and what you stop seeing when you cut.

The practical background is Minvo, an AI video product, where the team reduced automatic analytics events, sampled the traces of one heavy AI pipeline, fixed how large values were written into traces, and moved AI tracing to a server of our own. **That work was led by a colleague and not by me.** I use this telemetry as an engineer on the same product, and I describe the decisions and what I take from them. I leave out volumes, invoices and settings. All figures below are invented, and the code was written for this article.

## Four kinds of data with one name

"Observability" covers several things that are bought separately, read by different people, and wasted in different ways.

| Kind | Question it answers | Read by | Usually grows with |
| --- | --- | --- | --- |
| Product analytics | What do customers do? | Product and marketing | Clicks and page views |
| Metrics | Is the system healthy now? | On-call engineers | Different combinations of labels |
| Logs | What happened in this one case? | Engineers, support | Requests, and how talkative the code is |
| Traces | Where did the time go, and which step failed? | Engineers | Steps per job |
| AI traces | Why did the model answer like this? | AI engineers | Model calls, and the size of prompts |

The last row is technically a kind of trace. I list it separately because it is used differently. An ordinary trace is about time and errors. An AI trace is about content: the prompt version, the input, the answer, the tokens, the cost, and sometimes a score.

The first row does not belong with the others at all. Losing a product event changes a chart. Losing an operational signal can hide an outage. So product analytics should never be how you find out that something is broken, and an outage alert should never depend on a script that ad blockers remove.

Most waste comes from answering one question with the wrong kind of data. Counting requests by reading logs is expensive. Keeping every trace to know the average duration is more expensive. A metric does both for almost nothing.

## Why AI jobs are different

Take an invented pipeline that finds the best moments in a video. It splits the video into 12 parts, makes one model call for each, refines 20 candidates with one call each, and records the start and end of every stage.

| | Web request | AI job |
| --- | --- | --- |
| Recorded steps | 5 | 40 |
| Average size of a step | 1 KB | 25 KB |
| Data for each run | 5 KB | 1 MB |
| 1,000 runs a day, for 30 days | 150 MB | 30 GB |

Two numbers multiply here, steps and size. They lead to two separate bills, because some tools charge for the number of records and others for the amount of data. Before changing anything, find out which one you pay for. Shortening prompts in your traces saves nothing if the price is per event.

The estimate fits in one line:

```text
records per month = runs × steps per run × share of runs kept
data per month    = records × average size
stored data       = data per month × months of retention
```

It shows the four things you can change: the number of steps, the share kept, the size, and how long you keep it. It also shows why a new loop in the code can double a bill without any new customer.

## Automatic events: paying for a question nobody asked

Many analytics tools can record every click by themselves. It is a good offer at the beginning: you do not know your questions yet, and the data is there when you think of one. In PostHog, for example, [autocapture](https://posthog.com/docs/product-analytics/autocapture) is on by default on the web.

Later, the product sends its own named events for the actions that matter. From then on, one click may be stored twice, once as "Export started" and once as "a button with this class name was pressed". The second kind breaks when somebody changes the design, so people learn to use the first. The volume of the second keeps growing.

In our case the application already had named events, and the change was a single setting. The work was in the check before it. Turning off a source of events silently empties every chart and saved action built on it. So look for those first, replace the ones still in use with named events, and only then switch it off.

## Labels: the small field with the large bill

Metrics are cheap because they are added up. A counter for "requests by route and status" is a few hundred numbers, regardless of traffic. Add the customer's id as a label, and it becomes a separate series for each customer, route and status. Prometheus gives a direct warning: do not use labels for [values without a limit](https://prometheus.io/docs/practices/naming/), such as user ids or email addresses.

| Labels | Series |
| --- | --- |
| 40 routes × 5 status groups | 200 |
| … × 3 models | 600 |
| … × 5,000 customers | 3,000,000 |

AI products invite this mistake, because the interesting questions are about customers, models, prompt versions and videos. Some of these have a handful of values and some are endless. Put the first kind on metrics. Put the second on traces and log lines, where they are ordinary fields and cost no more than their length.

Watch for values that look limited and are not: a model name that includes a date, an error message with an id inside it, a URL with parameters. Use the route pattern instead of the address, and an error code instead of the message.

## The size of a trace

A step in a trace needs to say what was asked, what came back, and how large it was. It rarely needs the whole thing. Yet the easiest way to add tracing is a helper that records the arguments and the result of every function, and that helper will accept anything you give it.

A colleague found such a case in our code. A database column with binary content reached the helper, and was written into the trace as text, one number for each byte. It cost storage, but the worse effect was time: the conversion ran in the request, on the thread that serves everybody.

What makes this bug interesting is that the helper had a rule against it. The rule sat in the replacer function of `JSON.stringify`, which looks like the right place:

```ts
export const naive = (value: unknown) =>
  JSON.stringify(value, (_key, item) => (item instanceof Uint8Array ? '[binary]' : item))
```

For a plain `Uint8Array` this works. For a Node.js `Buffer`, it does not. A `Buffer` has a `toJSON` method, and `JSON.stringify` [calls it first](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify). By the time the replacer runs, it receives an ordinary object with a long list of numbers, and the check never matches. I ran it with 20 invented rows of 30 KB each. The output was over 2 million characters, and producing it took tens of milliseconds on my laptop.

The more reliable approach is to make a small copy first, and to serialise only that:

```ts
const SECRET = /(password|secret|token|authorization|cookie|api_?key|otp)$/i
const MAX_TEXT = 200
const MAX_ITEMS = 5

/** A small copy of a value for a span or a log line. Large data is described, not copied. */
export function preview(value: unknown, depth = 3): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}… (${value.length} characters)` : value
  }
  if (typeof value === 'bigint') return value.toString()
  if (value === null || typeof value !== 'object') return value

  // Must come before anything that calls JSON.stringify on the value.
  if (ArrayBuffer.isView(value)) return `[binary, ${value.byteLength} bytes]`
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
  if (value instanceof Error) return { name: value.name, message: preview(value.message) }
  if (depth === 0) return Array.isArray(value) ? `[${value.length} items]` : '[object]'

  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map((item) => preview(item, depth - 1))
    return value.length > MAX_ITEMS ? [...items, `… ${value.length - MAX_ITEMS} more`] : items
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SECRET.test(key) ? '[redacted]' : preview(item, depth - 1),
    ]),
  )
}
```

The same 20 rows become 233 characters. The depth limit also stops objects that refer to themselves, which would make `JSON.stringify` throw. Sizes are kept on purpose: "binary, 30000 bytes" is often the clue you need.

Two limits remain. An object with thousands of keys still produces thousands of entries. And hiding values by the name of their key is a safety net and not a privacy strategy, as described below.

For prompts and answers, cutting at 200 characters would destroy the point of the trace. Keep those complete for the runs you keep, and store other large inputs, such as transcripts, as a reference to the file. A trace should point at the video and not contain it.

## Sampling without losing the failures

If every run of a pipeline looks much like the last one, you do not need them all to understand it. You do need the unusual ones. That is the whole difficulty of sampling.

There are two moments at which you can decide:

| | At the start (head sampling) | At the end (tail sampling) |
| --- | --- | --- |
| Knows | The id, the type of job, the customer | Also duration, errors and cost |
| Cost | Almost none, nothing is recorded | Everything is held until the decision |
| Weakness | [Cannot promise to keep errors](https://opentelemetry.io/docs/concepts/sampling/) | Needs memory, and all steps in one place |

Langfuse, for example, samples [on the client, for whole traces](https://langfuse.com/docs/observability/features/sampling), which is the first kind. The OpenTelemetry Collector has a [tail sampling processor](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md) for the second. It has to keep the steps in memory while it waits, and all steps of one trace must reach the same instance.

A background job has an advantage here. It usually runs in one process, with a clear end, so the job itself can hold its steps and decide when it finishes. This is the rule I would use:

```ts
import { createHash } from 'node:crypto'

type Finished = { key: string; failed: boolean; durationMs: number; costUsd: number }
type Policy = { rate: number; slowMs: number; expensiveUsd: number }
type Decision = { keep: boolean; reason: 'error' | 'slow' | 'expensive' | 'sample'; weight: number }

/** A stable number from 0 up to 1. The same key gives the same number everywhere. */
export function position(key: string): number {
  return createHash('sha256').update(key).digest().readUInt32BE(0) / 2 ** 32
}

/** Decides once the work has finished. `weight` is how many runs this trace stands for. */
export function decide(run: Finished, { rate, slowMs, expensiveUsd }: Policy): Decision {
  if (!(rate >= 0 && rate <= 1)) throw new RangeError(`rate must be from 0 to 1, got ${rate}`)

  if (run.failed) return { keep: true, reason: 'error', weight: 1 }
  if (run.durationMs >= slowMs) return { keep: true, reason: 'slow', weight: 1 }
  if (run.costUsd >= expensiveUsd) return { keep: true, reason: 'expensive', weight: 1 }

  const keep = position(run.key) < rate
  return { keep, reason: 'sample', weight: keep ? 1 / rate : 0 }
}
```

### Why the choice should be repeatable

`Math.random() < 0.1` keeps the right share and still causes trouble. A retry of the same job makes a new decision, so you may see the second attempt without the first. Two services working on one job decide separately, and you get half a trace.

A decision based on a stable key avoids that. The same video always gets the same answer, in every process and on every attempt. If you later raise the rate, everything that was kept before is still kept, because the number belonging to a key does not move.

Choose the key with some care:

- Use the id of the piece of work, such as the video, and not the id of the attempt.
- Use different keys for unrelated pipelines, for example `moments:` or `captions:` before the id. Otherwise the same videos are chosen everywhere, and the others are never seen anywhere.
- Prefer a hash to a plain "every tenth id". Taking the remainder works when ids are consecutive. If a database hands out ids in steps of ten, it keeps all of them or none.

I tested the rule with 100,000 invented runs, of which one in 200 failed. At a rate of 10 percent it kept 10,448, including every failure, and it gave the same answer when asked again.

### What a kept trace stands for

After sampling, simple counting gives wrong answers. If all failures and a tenth of the successes are kept, a chart of kept traces will show almost ten times the real failure rate, and somebody will be woken up by it.

That is what `weight` is for. A sampled success at 10 percent stands for ten runs, and a failure stands for one. Adding up the weights in the test above gave 99,980, close to the real 100,000. Store the weight and the reason with the trace, or do not calculate totals from traces at all. The second is safer. Totals belong in metrics, which count every run before any sampling happens.

### What this rule cannot do

It decides at the end, so a job that is killed never reaches it. A process that runs out of memory takes its steps with it, and that is exactly the run you wanted. Write one small record when a job starts and another when it ends, outside the sampled trace. A start without an end is then visible, even though the details are gone.

It also only sees one process. If the job passes work to others, the decision has to travel with it, or be made in a collector that sees all the parts.

And "failed" must include failures that do not throw. A model that returns an empty answer finishes quickly, cheaply and without an exception. If your quality checks can recognise that, let them mark the run as failed before the decision is made.

## Money and tokens deserve their own record

An AI trace usually contains tokens and cost, which makes it tempting to use the tracing tool as the source for spending. Then somebody lowers the sampling rate, and spending appears to fall by 90 percent.

Keep the two apart. Record each model call in your own database, always, in a small row without any content:

| Field | Why |
| --- | --- |
| Customer, feature, job id | To answer "who" and "what for" |
| Provider and exact model | Prices differ, and names change |
| Prompt version | To compare cost before and after a change |
| Input, cached and output tokens | They have different prices |
| Attempt number and outcome | Failed calls can cost money too |
| Cost, and the price list used | So that old rows stay correct after a price change |

A row like this is tiny next to a prompt, so there is no reason to sample it. It answers what the business asks: what does one finished video cost, which feature is expensive, and how much do retries add? The trace answers a different question: why was this one so expensive? A tracing tool can [work out cost from tokens](https://langfuse.com/docs/observability/features/token-and-cost-tracking), and that is convenient while you investigate. Compare your own totals with the provider's invoice each month. If they drift apart, some code path is calling a model without recording it.

## Log lines that can be searched

Logs are the most flexible kind of data and the easiest to fill with noise. A sentence such as "Processing video 42 for customer 7" can be read by a person and hardly by anything else. Write one structured line at the end of each piece of work instead:

```json
{
  "event": "moments.finished",
  "outcome": "failed",
  "errorCode": "MODEL_TIMEOUT",
  "videoId": "video_42",
  "attempt": 2,
  "durationMs": 48210,
  "modelCalls": 31,
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "traceKept": true
}
```

One wide line replaces ten narrow ones, and it can be filtered by any field. The `traceId` connects it to the details, and `traceKept` tells the reader whether looking for them is worth the time. Without that field, people will search for traces that were never stored, and conclude that tracing is broken.

Write an error once, where it is handled. The same exception logged at five levels is five times the volume and no more information.

## An architecture for all of it

```flow
Each signal gets its own path, and only traces are sampled.
Source: Application | Background jobs | Browser
Clean: !Allowed fields only | !Size limits
Split: Metrics | Log lines | Traces | Usage rows | Named events
Decide: Keep all errors | !Sample ordinary traces
Store: Short, with content | Long, only totals
```

The order matters. Cleaning comes first, inside the application, because data that never leaves the process cannot leak from a supplier. Splitting comes before sampling, so that metrics and usage rows are complete whatever happens to the traces. Storage comes last, and differs for each kind.

Retention is the cheapest setting to change and the one most often left alone. In a self-hosted Langfuse, for example, data stays [for ever by default](https://langfuse.com/docs/administration/data-retention). A starting point, to be adapted to your needs and legal duties:

| Data | Useful for | Keep |
| --- | --- | --- |
| Ordinary traces with content | This week's investigation | 14 to 30 days |
| Traces of errors | Comparing with the next failure | 30 to 90 days |
| Log lines | Support questions | 30 days |
| Metrics | Trends and seasons | A year or more, in lower resolution |
| Usage rows | Finance, pricing | As long as your accounts require |
| Chosen examples for testing prompts | Quality tests | Until replaced, after removing personal data |

## Private data ends up here by accident

Nobody plans to store customer data in a tracing tool. It arrives because a helper records whatever a function receives. In an AI product, that includes the text itself: transcripts, messages, names, and whatever a customer typed into a prompt.

OpenTelemetry is clear that it [cannot know what is sensitive](https://opentelemetry.io/docs/security/handling-sensitive-data/) in your system, and that you are responsible for it. Some rules that hold up well:

- **Prefer a list of what is allowed.** A list of forbidden names is always missing the next one. For ordinary steps, record named fields and not whole objects.
- **Look at values as well as names.** A signed link is a credential inside a field called `url`. So are the parameters of a sign-in callback. Remove the query part of addresses unless you need it.
- **Clean everything that is sent,** including the name of a step, the error message and the stack trace. Data also leaves through automatic instrumentation, which does not use your helper.
- **Use your own ids.** An internal customer id can be looked up by those who are allowed to. An email address can be read by everybody with access to the tool.
- **Include the tool in deletion.** When a customer asks for their data to be deleted, traces are part of it. Short retention makes this far easier.
- **Test it.** Send a fake secret through each path, and check that it does not appear at the other end.

OWASP's [logging guide](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) has a good list of what should not be recorded, with access tokens, session ids and passwords on it. Cost and privacy agree here: the data you do not collect is the cheapest and the safest.

## Managed or self-hosted

For AI traces we first used a hosted service, and later moved to our own installation of the same tool. The reason was compatibility with a current version of its client, and not price. I would not present it as a saving, because I have no verified figure that includes the work.

Self-hosting removes the price for each record and gives you the servers, the upgrades, the backups and the repairs, perhaps during your own outage. The size of the system behind it matters as well. Langfuse, for instance, needs [PostgreSQL, ClickHouse, Redis or Valkey, and object storage](https://langfuse.com/self-hosting) besides its own two services. That is reasonable for a team that already runs such things, and a lot to take on for a graph.

Two rules apply to both. Do not run the watcher on the machine it watches. And make the application indifferent to it: sending has to happen in the background, with a time limit and a full queue that drops data instead of waiting. A tracing server that is slow should cost you traces, never customer requests.

Then watch the pipeline itself. A broken exporter looks exactly like a quiet day. Send one artificial trace every hour, and raise an alert when it does not arrive.

## What you stop seeing

Every reduction creates a blind spot. That is acceptable when it is chosen, and dangerous when it is found out during an incident.

| Reduction | What can disappear | What to keep instead |
| --- | --- | --- |
| Automatic clicks off | Use of features without a named event | An event for each important action |
| Traces sampled | The one run a customer asks about | A way to force tracing for a customer or job |
| Prompts shortened | The end of the prompt, where the mistake is | Complete content for kept runs |
| Shorter retention | Slow changes over months | Metrics for a year, and a chosen test set |
| Labels removed | One customer's bad day hidden in an average | Customer id on log lines |
| Only errors kept | What normal looks like | A sample of successes as well |

The second row is the one that hurts most in daily work. Support asks about a video, and its trace was not among the lucky ones. Being able to run that job again with tracing forced on is worth building on the same day as the sampling.

## Less data is not yet less money

It is easy to report "we cut events by half" as a saving. It is a reduction in usage. Whether it saves money depends on the contract:

- With a free allowance, going from just above it to just below removes the whole charge. Going from far below to further below removes nothing.
- With a fixed plan or a yearly commitment, nothing changes until the renewal.
- With self-hosting, half the data means a quieter server at the same price.
- The change itself took hours, and may cost more in a slower investigation later.

How this line compares with the others on the invoice is the subject of [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs).

So write it down in this form, with your own numbers:

```text
net saving = old invoice − new invoice
             − new servers and storage
             − hours to build and run it × hourly cost
```

Compare full months, for the same scope, and note what else changed in the meantime. Until the invoices are there, say "fewer events" and not "lower costs". I hold this article to the same rule, which is why it describes reductions and claims no amount.

## Where to start

1. List the tools, what each one charges for, and who opened it in the last month.
2. Sort the sources by volume. A few of them usually produce most of it.
3. Turn off automatic events, after checking what depends on them.
4. Put a size limit on recorded values. It protects speed and privacy too.
5. Set a retention period for everything that has none.
6. Move spending and totals out of traces, into rows and metrics.
7. Only then sample, with a repeatable key, all failures kept, and a way to force a trace.

Sampling is last because it removes information you may need, and the earlier steps can make it unnecessary.

A good test for the result is a question from real life: a customer says their video failed yesterday at four. If you can find out why in a few minutes, you are collecting enough. Everything beyond that should have to explain itself.

The payload problem behind the tracing example is described from the other side in [Reducing Database and API Payloads](/writing/reducing-database-and-api-payloads). For recording what an agent was allowed to do, which must never be sampled, see [Human-in-the-Loop AI Agents](/writing/human-in-the-loop-ai-agents). The product itself is described in the [Minvo case study](/work/minvo).

The code was type-checked in strict mode and tested, including invalid rates, errors at every rate, raised rates, objects that contain themselves, binary data and invalid dates. The thresholds and periods are starting points. Choose yours from your own data.

## References

- [OpenTelemetry: sampling](https://opentelemetry.io/docs/concepts/sampling/)
- [OpenTelemetry: handling sensitive data](https://opentelemetry.io/docs/security/handling-sensitive-data/)
- [OpenTelemetry Collector: tail sampling processor](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md)
- [OpenTelemetry: conventions for generative AI](https://github.com/open-telemetry/semantic-conventions-genai)
- [Prometheus: metric and label naming](https://prometheus.io/docs/practices/naming/)
- [Langfuse: sampling](https://langfuse.com/docs/observability/features/sampling)
- [Langfuse: data retention](https://langfuse.com/docs/administration/data-retention)
- [PostHog: autocapture](https://posthog.com/docs/product-analytics/autocapture)
- [OWASP: logging cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
