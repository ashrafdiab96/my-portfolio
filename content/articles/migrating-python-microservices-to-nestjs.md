---
title: Migrating Five Python Microservices into a NestJS Monorepo
summary: Rewriting services is the easy part. The difficult part is finding the behaviour nobody documented and switching over while customers keep using the product.
category: Architecture
tags: NestJS, TypeScript, Monorepo, Migration, Testing
editorial: 2026-06-14
published: 2026-12-27
status: published
---

At Minvo I migrated five Python/Flask microservices into a TypeScript monorepo built on NestJS. This article is about how to approach a migration like that: when it makes sense, what to do first, and where it tends to go wrong.

It is general advice informed by that work, and not a record of it. The examples are written for this article and do not describe how Minvo is built.

## Why merge services at all

The reason is rarely the framework. Python is a good language and Flask is dependable. In a system split between Python services and a TypeScript application, the cost usually sits at the boundary between them.

Without generated types, a payload that crosses that boundary is defined twice, once on each side, and nothing checks that the two agree. Rename a field in one place and the failure appears at run time in another. Shared rules tend to be written in both languages, and one feature can need several deployments.

Microservices pay for themselves when parts of a system need to scale, deploy or fail independently, or when separate teams own them. When one team changes several services together for most features, the network boundary adds cost and returns little.

## Options worth considering

| Option | Good when | Cost |
| --- | --- | --- |
| Keep the services, generate types from OpenAPI | The boundaries are right and only the types hurt | Two ecosystems to maintain |
| Consolidate into one Python service | The team is mostly Python | The frontend boundary stays untyped |
| Move into a TypeScript monorepo | The rest of the product is TypeScript | A real rewrite, with real risk |

If generated types solve your problem, stop there. It is a fraction of the work. A rewrite has to be justified by how the team works every day, not by preference.

## Write down the behaviour first

Old services contain decisions that exist only in code. A field is sometimes a string and sometimes a number. An endpoint returns 200 with an error inside. Some client depends on both.

Before writing any NestJS code, list for each endpoint:

- who calls it, including scheduled jobs and other services
- what it accepts in practice, which is rarely what it claims to accept
- its side effects, such as rows written, messages sent and files created
- how it fails, and what callers do about it

Then turn that into tests that run against the old service. Characterization tests describe what the system does, bugs included. The same tests later run against the replacement, so "it behaves the same" becomes something you can check.

For reads, this can be as simple as recording replies and comparing them. The function does not care which service it is pointed at.

```ts
import { isDeepStrictEqual } from 'node:util'

type Reply = { status: number; body: unknown }
type Recorded = { name: string; path: string; expected: Reply }

export async function compare(baseUrl: string, cases: Recorded[]) {
  const differences: string[] = []
  for (const { name, path, expected } of cases) {
    const response = await fetch(new URL(path, baseUrl))
    const actual: Reply = { status: response.status, body: await response.json() }
    if (!isDeepStrictEqual(actual, expected)) differences.push(name)
  }
  return differences
}
```

Real replies contain timestamps, generated ids and lists without a fixed order. Normalise those before comparing, or the test will fail for reasons nobody cares about, and people will stop reading it. Recorded replies can also contain customer data, so build them from test accounts.

Some differences will be old bugs. Decide on each one deliberately: keep it because a client depends on it, or fix it as a separate change that you announce.

## Contracts before implementation

With behaviour recorded, define the new contract as a schema. In a TypeScript monorepo the schema validates at run time and gives both sides their types.

```ts
// packages/contracts/src/reports.ts
import { z } from 'zod'

export const exportReportInput = z.object({
  reportId: z.uuid(),
  format: z.enum(['pdf', 'csv', 'xlsx']),
})

export const exportReportOutput = z.object({
  jobId: z.string(),
  status: z.enum(['queued', 'running']),
})

export type ExportReportInput = z.infer<typeof exportReportInput>
export type ExportReportOutput = z.infer<typeof exportReportOutput>
```

The API layer then becomes thin. A router validates, checks access and delegates. The service holds the logic and knows nothing about transport.

```ts
@Injectable()
export class ReportService {
  constructor(
    private readonly reports: ReportRepository,
    private readonly jobs: ExportQueue,
  ) {}

  async export(userId: string, input: ExportReportInput): Promise<ExportReportOutput> {
    const report = await this.reports.findOwned(userId, input.reportId)
    if (!report) throw new NotFoundException('Report not found')
    return this.jobs.enqueue({ reportId: report.id, format: input.format })
  }
}
```

`findOwned` takes the user as well as the report, so there is no way to load a report without saying who is asking. That is a small thing to carry over from a rewrite, and it is easier to add now than later.

The extra layer costs a file for simple endpoints. It pays off when a background worker or an MCP server needs the same logic, because neither has to go through HTTP to reach it.

## Move one service at a time

A single switch-over concentrates all the risk in one evening. The alternative is to put a routing layer in front, move one capability, watch it, and continue.

```flow
Moving one capability from the old service to the new one.
Record: Behaviour inventory | Characterization tests
Build: Shared contract | NestJS module
Compare: !Same tests on both | !Read-only shadow traffic
Switch: Small share of traffic | All traffic
Retire: Old service removed
```

To move a small share of traffic, choose by account and not by request. Otherwise the same customer meets both versions in one session.

```ts
import { createHash } from 'node:crypto'

export function pickBackend(accountId: string, percentOnNew: number): 'old' | 'new' {
  const bucket = createHash('sha256').update(accountId).digest().readUInt32BE(0) % 100
  return bucket < percentOnNew ? 'new' : 'old'
}
```

The hash keeps each account on the same side, and raising the percentage only ever moves accounts forward. Setting it to zero is the rollback, so keep it in configuration that does not need a deployment to change.

Start with a service that is useful but not critical. The first migration mostly tests your process: deployment, logging, configuration and rollback. You want to find those problems on something that can afford them.

Shadow traffic means sending a copy of real requests to the new service and comparing the answers. It works well for reads. For writes it is dangerous, since a shadowed write is still a write. Use a separate database, or rely on tests.

## Leave the data where it is

Changing the code and the schema together gives you two possible causes for every bug. It also removes your way back, because the old service cannot read the new schema.

Point the new service at the existing tables first. Improve the schema after the old service is gone. While both are running, try to have only one of them write to a given table. Two writers with slightly different rules will corrupt data slowly enough that nobody notices for weeks.

A gradual rollout of a write path breaks that rule by design, since some accounts write through the old service and some through the new one. Accept that only when the characterization tests cover the writes, and keep the period short. If a rule cannot be matched exactly, move that write path for everyone at once.

When the schema does change, do it in steps that both versions can live with: add the new column, write to both, move the readers, and only then remove the old one.

## Test against a real database

A mocked repository confirms that your code calls the functions you told it to call. It does not find a wrong join, a missing constraint or a transaction that does not roll back, and these are exactly the errors a migration introduces.

Running tests against a real database is slower. Keep pure logic in fast unit tests and use the database for anything whose correctness depends on a query.

```ts
it('does not return a report that belongs to someone else', async () => {
  const owner = await createUser(db)
  const other = await createUser(db)
  const report = await createReport(db, { ownerId: owner.id })

  await expect(
    service.export(other.id, { reportId: report.id, format: 'pdf' }),
  ).rejects.toThrow('Report not found')
})
```

## Watch the details that differ between languages

These translate badly between Python and TypeScript, and none of them cause a type error:

- **Integers.** Python integers have no size limit. JavaScript numbers lose precision above 2^53, so large ids must travel as strings.
- **Missing values.** Python has `None`. JavaScript has `null` and `undefined`, and `undefined` disappears from JSON.
- **Truthiness.** An empty list is falsy in Python and truthy in JavaScript. A direct translation of `if items:` is a bug.
- **Dates.** A Python `datetime` without a time zone and a JavaScript `Date` do not mean the same thing.
- **CPU-heavy work.** Long computations block the Node.js event loop. Move them to background jobs.

If a service is heavy in numerical work or depends on Python machine learning libraries, leave it in Python. One well-defined Python service beside a TypeScript monorepo is a sound architecture.

## Plan the way back

A rollback plan is a list of answers, written before the switch:

- **What triggers it?** Pick numbers in advance, such as an error rate or a latency limit. During an incident, everyone finds a reason to wait five more minutes.
- **Who decides, and how long does it take?** If going back needs a build, it is too slow.
- **What happens to data written since?** The old service has to be able to read rows the new one created. This is the main reason to leave the schema alone.
- **What about work in progress?** Queued jobs may have been created by one version and be picked up by the other. Either both understand the format, or the queue is drained first.

Then try it. Send a little traffic to the new service, move it back, and check that nothing was lost.

## Know how it behaves after the switch

Tracing should exist before the first cutover. With OpenTelemetry in both the old and the new path, you can compare latency and errors for the same operation. Without it, "the new service feels slower" is an opinion.

Keep the old service deployable until the new one has been through a full business cycle, including the job that runs once a month. Then delete it. A retired service that is still running is a security problem with no owner.

## Takeaways

1. Merge services because of how the team works, not because of how the diagram looks.
2. Record existing behaviour as tests before you replace it.
3. Move one capability at a time, with a way back.
4. Change the code or the schema, never both in one step.
5. Decide what triggers a rollback before you need one, and practise it.
6. Keep Python where Python is the right tool.

## References

- [Martin Fowler: strangler fig application](https://martinfowler.com/bliki/StranglerFigApplication.html)
- [Martin Fowler: parallel change](https://martinfowler.com/bliki/ParallelChange.html)
- [NestJS: providers](https://docs.nestjs.com/providers)
- [OpenTelemetry: language support](https://opentelemetry.io/docs/languages/)
- [MDN: MAX_SAFE_INTEGER](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER)
