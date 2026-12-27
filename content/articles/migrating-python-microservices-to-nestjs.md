---
title: Migrating Five Python Microservices into a NestJS Monorepo
summary: Rewriting services is the easy part. The difficult part is finding the behaviour nobody documented and switching over while customers keep using the product.
category: Architecture
tags: NestJS, TypeScript, Monorepo, Migration, Testing
published: 2026-12-20
status: draft
---

At Minvo I migrated five Python/Flask microservices into a TypeScript monorepo built on NestJS. This article is about how to approach a migration like that: when it makes sense, what to do first, and where it tends to go wrong. The examples are simplified and are not production code.

## Why merge services at all

Flask was not the problem. Python is a good language and Flask is a dependable framework. The cost came from the boundary between the services and everything else, which was already TypeScript.

Every payload that crossed that boundary was defined twice, once on each side, and nothing checked that the two agreed. Rename a field in one place and the failure appears at run time in another. Shared rules had to be written in both languages, and a change to one feature could touch several deployments.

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

## Contracts before implementation

With behaviour recorded, define the new contract as a schema. In a TypeScript monorepo the schema validates at run time and gives both sides their types.

```ts
// packages/contracts/src/clips.ts
import { z } from 'zod'

export const renderClipInput = z.object({
  clipId: z.string().uuid(),
  format: z.enum(['portrait', 'square', 'landscape']),
})

export const renderClipOutput = z.object({
  jobId: z.string(),
  status: z.enum(['queued', 'running']),
})

export type RenderClipInput = z.infer<typeof renderClipInput>
export type RenderClipOutput = z.infer<typeof renderClipOutput>
```

The API layer then becomes thin. A router validates, checks access and delegates. The service holds the logic and knows nothing about transport.

```ts
@Injectable()
export class ClipService {
  constructor(
    private readonly clips: ClipRepository,
    private readonly jobs: RenderQueue,
  ) {}

  async render(userId: string, input: RenderClipInput): Promise<RenderClipOutput> {
    const clip = await this.clips.findOwned(userId, input.clipId)
    if (!clip) throw new NotFoundException('Clip not found')
    return this.jobs.enqueue({ clipId: clip.id, format: input.format })
  }
}
```

This costs an extra file for simple endpoints. It pays off when a background worker or an MCP server needs the same logic, because neither has to go through HTTP to reach it.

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

Start with a service that is useful but not critical. The first migration mostly tests your process: deployment, logging, configuration and rollback. You want to find those problems on something that can afford them.

Shadow traffic means sending a copy of real requests to the new service and comparing the answers. It works well for reads. For writes it is dangerous, since a shadowed write is still a write. Use a separate database, or rely on tests.

## Leave the data where it is

Changing the code and the schema together gives you two possible causes for every bug. It also removes your way back, because the old service cannot read the new schema.

Point the new service at the existing tables first. Improve the schema after the old service is gone. While both are running, only one of them should write to a given table. Two writers with slightly different rules will corrupt data slowly enough that nobody notices for weeks.

## Test against a real database

A mocked repository confirms that your code calls the functions you told it to call. It does not find a wrong join, a missing constraint or a transaction that does not roll back, and these are exactly the errors a migration introduces.

Running tests against a real database is slower. Keep pure logic in fast unit tests and use the database for anything whose correctness depends on a query.

```ts
it('does not return a clip that belongs to someone else', async () => {
  const owner = await createUser(db)
  const other = await createUser(db)
  const clip = await createClip(db, { ownerId: owner.id })

  await expect(
    service.render(other.id, { clipId: clip.id, format: 'portrait' }),
  ).rejects.toThrow('Clip not found')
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

## Know how it behaves after the switch

Tracing should exist before the first cutover. With OpenTelemetry in both the old and the new path, you can compare latency and errors for the same operation. Without it, "the new service feels slower" is an opinion.

Keep the old service deployable until the new one has been through a full business cycle, including the job that runs once a month. Then delete it. A retired service that is still running is a security problem with no owner.

## Takeaways

1. Merge services because of how the team works, not because of how the diagram looks.
2. Record existing behaviour as tests before you replace it.
3. Move one capability at a time, with a way back.
4. Change the code or the schema, never both in one step.
5. Keep Python where Python is the right tool.
