---
title: Designing Shared Packages and Type-Safe Contracts in a NestJS Monorepo
summary: How to decide what becomes a shared package, which way dependencies may point, and how to test a contract that several apps rely on.
category: Architecture
tags: Monorepo, NestJS, TypeScript, tRPC, Zod
editorial: 2026-08-09
published: 2026-12-27
status: published
---

In a monorepo, using code from somewhere else costs one import. That is why teams choose it, and it is also how the design is lost. Every import is a decision about which parts may change separately, and nobody reviews it as one.

I learned this through a small mistake in our own repository. We had a package of general helpers called `utils`, used by the backend, the background jobs and the browser application. It also contained the client that posts messages to Slack. Nothing was broken. But the browser application now depended on a package that installed a server library, and nothing in the repository said that this was wrong. I moved the client into a second package for server code. The change was a few lines. The missing part was a rule.

This article is about such rules: what deserves to be a package, which way dependencies may point, what a contract has to promise, and how to check all of it without relying on memory. I work on the NestJS backend and the shared packages at Minvo, together with colleagues who built the first version of the repository. The advice comes from that work. The code does not: it is a small invoicing product, written and tested for this article.

If you are still deciding whether to move services into a monorepo, or how to do it safely, start with [Migrating Five Python Microservices into a NestJS Monorepo](/writing/migrating-python-microservices-to-nestjs). This one begins where that one ends.

## What one repository gives you, and what it does not

| Question | One repository | Several repositories |
| --- | --- | --- |
| Change a contract and all its users | One pull request | One release per repository, in order |
| Different versions of a shared library | Hard, and usually unwanted | Normal |
| Who may change what | Needs rules inside the repository | Follows from access |
| Build time | Grows, unless you build only what changed | Stays small per repository |
| Finding every use of something | A search | A search in each, if you know them all |
| Accidental coupling | One import away | Needs a published package |

The last row is the trade. Several repositories make sharing expensive, so people share little and copy much. One repository makes it free, so people share too much. Neither price is right by itself. In a monorepo, you add the friction back on purpose, in the places where it helps.

Separate repositories remain the better choice when teams release on different schedules, when parts of the code have different access rules, or when outside customers install your packages and need versions they can stay on.

## Apps, packages and modules

Three words are often mixed up, and each has a different job.

- **An app** is something you deploy. It has a process, a configuration and a release.
- **A package** is code that more than one app uses. It has no process, and it does not know who calls it.
- **A module** is a part of one app. In NestJS it is a class that groups providers and decides which are visible to others.

Most code belongs in a module. A domain such as billing does not become a package because it is important. It becomes one when a second app needs it.

```flow
Dependencies point down. Nothing in a lower layer knows what is above it.
Apps: Web | API | Worker
Infrastructure: Database | Storage | Email
Domain: Rules used by several apps
Contracts: Schemas and types | !Nothing but Zod
```

The order is not about importance. It is about who has to change when something else does. A contract is used by everything, so it must depend on almost nothing. An app is used by nobody, so it may depend on anything.

## Make the direction a rule

A drawing like the one above is true on the day it is drawn. To keep it true, let each package state its place in its own `package.json`, and let a script compare that with its dependencies.

```json
{
  "name": "@acme/contracts",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./invoices": { "types": "./dist/invoices.d.ts", "default": "./dist/invoices.js" }
  },
  "scripts": { "build": "tsc", "test": "node --test \"dist/**/*.test.js\"" },
  "dependencies": { "zod": "^4.0.0" },
  "acme": { "layer": "contract", "runsIn": "anywhere" }
}
```

The `acme` block is our own. Two facts are enough: the layer, and whether the package may end up in a browser.

```ts
import { globSync, readFileSync } from 'node:fs'

/** Lowest first. A package may depend only on a layer below its own. */
const LAYERS = ['contract', 'domain', 'infrastructure', 'app']
/** What a package that reaches the browser may install. */
const BROWSER_SAFE = ['zod']

type Manifest = {
  name: string
  dependencies?: Record<string, string>
  acme: { layer: string; runsIn: 'anywhere' | 'server' }
}

export const readManifests = (): Manifest[] =>
  globSync('{apps,packages}/*/package.json').map((file) => JSON.parse(readFileSync(file, 'utf8')))

export function workspaceProblems(manifests: Manifest[]) {
  const ours = new Map(manifests.map(({ name, acme }) => [name, acme]))
  const problems: string[] = []
  for (const { name, dependencies = {}, acme } of manifests) {
    if (!LAYERS.includes(acme.layer)) problems.push(`${name}: unknown layer "${acme.layer}"`)
    for (const dependency of Object.keys(dependencies)) {
      const target = ours.get(dependency)
      if (target && LAYERS.indexOf(target.layer) >= LAYERS.indexOf(acme.layer)) {
        problems.push(`${name} (${acme.layer}) must not depend on ${dependency} (${target.layer})`)
      }
      const safe = target ? target.runsIn === 'anywhere' : BROWSER_SAFE.includes(dependency)
      if (acme.runsIn === 'anywhere' && !safe) {
        problems.push(`${name} reaches the browser, so it must not use ${dependency}`)
      }
    }
  }
  return problems
}
```

Run it in CI and fail when the list is not empty. The Slack client would have been reported by the last condition on the day it was added.

A package may depend only on a layer *below* its own, and not on one beside it. That is strict, and it brings something for free: circular dependencies between packages become impossible, because a circle needs at least one step that does not go down. When two packages in the same layer want each other, the part they share usually belongs one layer lower.

The script reads what a package declares. An import that works by accident, because another package installed the library, is not declared and not seen. Package managers that isolate dependencies catch that case. So does Turborepo's `boundaries` command, which was still [marked experimental](https://turborepo.dev/docs/reference/boundaries) when I wrote this.

## Give every package a front door

The `exports` field decides what other packages can import. With the manifest above, `@acme/contracts/invoices` works and `@acme/contracts/dist/invoices.js` does not: Node.js [refuses paths that are not listed](https://nodejs.org/api/packages.html#exports), and TypeScript follows the same rule with modern module resolution. You can rename every internal file without asking anyone.

I prefer several named entrances to one large index file. An index that exports everything makes each user load everything, and it hides which parts are used. It also makes cycles easier to create. If a file imports its neighbour through the index of its own folder, the index may import that file before it has finished loading. TypeScript accepts this. At run time the import is `undefined`, and in NestJS the visible symptom is a provider that cannot be resolved, some distance from the cause. We have had to fix one of these. The solution was to import the neighbour directly.

You also have to choose what the exports point at:

| Exports point to | Good | Costs |
| --- | --- | --- |
| TypeScript source | No build step, changes show at once | Every user must be able to compile it |
| Compiled JavaScript | Works in plain Node.js, results can be cached | Build order matters |

Turborepo calls these [just-in-time and compiled packages](https://turborepo.dev/docs/core-concepts/internal-packages). Source works well as long as every user is a bundler or a tool that reads TypeScript. The trouble starts with the one user that is plain Node.js in a production image. Pick one as the default and write down the exceptions. The examples here are compiled.

## What a contract contains

A contract is what two sides agree on: names, types, limits, and what may be missing. Write it as a schema. The schema checks real data at run time, and TypeScript derives the types from it.

```ts
import { z } from 'zod'

export const listInvoicesInput = z.object({
  status: z.enum(['open', 'paid', 'void']).optional(),
  cursor: z.uuid().optional(),
})

export const invoice = z.object({
  id: z.uuid(),
  /** Smallest currency unit, so no rounding on the way to the browser. */
  totalCents: z.int(),
  currency: z.string().length(3),
  issuedAt: z.iso.datetime(),
})

export const invoicePage = z.object({
  items: z.array(invoice),
  nextCursor: z.uuid().nullable(),
})

export type ListInvoicesInput = z.infer<typeof listInvoicesInput>
export type InvoicePage = z.infer<typeof invoicePage>
```

What is left out matters as much:

- **No server code.** No database types, no NestJS decorators, no environment variables.
- **No business rules.** "A void invoice cannot be paid" belongs to the domain. The contract only says that `void` is a possible status.
- **Nothing that JSON cannot carry.** A `Date` becomes a string on the way, so the contract says string.

Not every type belongs here either. With tRPC, the browser application can derive the input and output types of each procedure from the router. Copying them into a shared package gives you a second definition to maintain. I would put a schema into the contracts package when at least one of these is true: a form validates with it before sending, a background job reads the same shape, or somebody outside the repository depends on it. Otherwise it can live beside its router.

## Connect the contract to the API

In a NestJS module, the router is an ordinary provider. It names the contract and passes the work on:

```ts
import { Injectable } from '@nestjs/common'
import { invoicePage, listInvoicesInput } from '@acme/contracts/invoices'
import { router, signedIn } from '../../trpc.js'
import { InvoicesService } from './invoices.service.js'

@Injectable()
export class InvoicesRouter {
  constructor(private readonly invoices: InvoicesService) {}

  readonly router = router({
    list: signedIn
      .input(listInvoicesInput)
      .output(invoicePage)
      .query(({ ctx, input }) => this.invoices.list(ctx.accountId, input)),
  })
}
```

The `.output()` line looks unnecessary, since TypeScript already knows the return type. But a type does not remove anything. If the service returns an object with one property too many, the compiler accepts it in many situations and the property travels to the browser. With an output schema, Zod drops keys that are not in the contract. In the test for this article, the service returns an internal note on purpose, and the client never receives it.

This costs some time for every reply. For a list of fifty rows it is not worth discussing. For a very large reply, measure it, and first ask why the reply is so large.

On the other side, the client needs only the type of the router:

```ts
import { createTRPCClient, httpBatchLink } from '@trpc/client'
import type { AppRouter } from '@acme/api'

const api = createTRPCClient<AppRouter>({ links: [httpBatchLink({ url: '/trpc' })] })
const page = await api.invoices.list.query({ status: 'open' })
```

`import type` is erased when the code is compiled, so no server code reaches the browser. It is still a dependency from one app to another, which the layer rule forbids. Declare it under `devDependencies`, which the script does not read, and treat it as the one deliberate exception. The other cost is that the type checker of the web application now has to understand the whole router. When that becomes slow, generating a file with only the router's type is a common way out.

## Keep the database behind the module

It is tempting to derive the contract from the Drizzle table. The columns are already described, and there are tools for it. For an internal admin screen I would do it. For a product API it reverses a default: every new column becomes public unless somebody remembers to exclude it.

I keep two descriptions, and one place that translates between them:

```ts
import { Inject, Injectable } from '@nestjs/common'
import type { InvoicePage, ListInvoicesInput } from '@acme/contracts/invoices'
import { type Database, invoices } from '@acme/db'
import { and, asc, eq, gt } from 'drizzle-orm'

export const DATABASE = Symbol('DATABASE')
const PAGE_SIZE = 50

@Injectable()
export class InvoiceRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async page(accountId: string, { status, cursor }: ListInvoicesInput): Promise<InvoicePage> {
    const rows = await this.db
      .select({
        id: invoices.id,
        totalCents: invoices.totalCents,
        currency: invoices.currency,
        issuedAt: invoices.issuedAt,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.accountId, accountId),
          status ? eq(invoices.status, status) : undefined,
          cursor ? gt(invoices.id, cursor) : undefined,
        ),
      )
      .orderBy(asc(invoices.id))
      .limit(PAGE_SIZE + 1)

    const items = rows.slice(0, PAGE_SIZE)
    return {
      items: items.map((row) => ({ ...row, issuedAt: row.issuedAt.toISOString() })),
      nextCursor: rows.length > PAGE_SIZE ? items[PAGE_SIZE - 1].id : null,
    }
  }
}
```

The columns are named one by one. That is what keeps an internal column out of the query, and not only out of the reply. The account comes first in the signature, so there is no way to ask for a page without saying whose it is.

The table definition itself lives in the `db` package, because the API and the worker use the same tables and should not describe them twice. Queries stay in the module that owns them. A shared package full of queries soon has functions with six optional parameters, one for each caller.

## Modules need a public surface as well

Packages have `exports`. Inside the API, NestJS offers something similar, because a module [hides its providers unless it exports them](https://docs.nestjs.com/modules):

```ts
@Module({
  providers: [InvoiceRepository, InvoicesService, InvoicesRouter],
  // The module's public surface. The repository stays private.
  exports: [InvoicesService, InvoicesRouter],
})
export class InvoicesModule {}
```

A reports module can inject `InvoicesService`. If it asks for the repository, the application does not start.

I reorganised our backend along these lines after a period in which its folders followed the history of the code. Every domain received its own module, with its router, services, schemas and tests side by side. The useful part was what stopped working. Missing exports and providers registered in the wrong place had been hidden by the old structure. Each was a dependency that nobody had declared.

NestJS checks injection. It does not check imports, so a file can still reach into another module and use a helper directly. The same kind of script closes that gap:

```ts
import { globSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

/** Imports that reach inside another module instead of using its index file. */
export function modulesProblems(root: string) {
  const problems: string[] = []
  for (const file of globSync('**/*.ts', { cwd: root })) {
    const path = resolve(root, file)
    const [owner] = file.split(/[\\/]/)
    for (const [, target] of readFileSync(path, 'utf8').matchAll(/from ['"](\.[^'"]+)['"]/g)) {
      const [other, ...rest] = relative(root, resolve(dirname(path), target)).split(/[\\/]/)
      const outside = other === '..' || other === owner
      if (!outside && rest.join('/') !== 'index.js') problems.push(`${file} imports ${target}`)
    }
  }
  return problems
}
```

It reads relative imports only. If you use path aliases, add them, or use a lint rule that resolves modules properly.

When two modules need each other, NestJS has `forwardRef`, and its documentation recommends [avoiding the cycle where possible](https://docs.nestjs.com/fundamentals/circular-dependency). There are usually two ways out. Move the shared part into a third module that both import. Or let one side announce what happened, and let the other react.

## Configuration belongs to the app

A shared package should not read `process.env` when it is imported. If it does, importing one helper from it in a test requires a database address, and a missing variable fails in a place that says nothing about the cause.

Let the package describe the settings it needs, and let the app decide when to read them:

```ts
import { z } from 'zod'

/** Reads the settings one process needs, once, when it starts. */
export function readConfig<Shape extends z.ZodRawShape>(
  shape: Shape,
  env: Record<string, string | undefined> = process.env,
) {
  const result = z.object(shape).safeParse(env)
  if (result.success) return result.data

  // Names only. The value may be a secret, and this text ends up in logs.
  const names = new Set(result.error.issues.map(({ path }) => String(path[0])))
  throw new Error(`Missing or invalid settings: ${[...names].sort().join(', ')}`)
}
```

The database package exports `databaseSettings = { DATABASE_URL: z.url() }`. The API starts with `readConfig({ ...databaseSettings, PORT: z.coerce.number().default(3000) })`. The worker combines a different set. Each process checks everything it needs before it accepts work, and asks for nothing else.

The alternative is to read a variable on first use. It needs less wiring, and we use it in places. Its weakness is timing. A missing setting is found by the first request that needs it, and not by the deployment.

Shared infrastructure such as tracing, storage and email follows the same idea. The package offers a function that receives its settings and returns a client. It does not create one while it is being imported, because that would open connections in every test and every script that touches it.

## Test the contract, not only the code

The compiler compares both sides of a contract as they are today. Production does not consist of today's code only. A browser tab opened yesterday runs yesterday's version, and a job may have been waiting in the queue since before the deployment. The compiler reports nothing, because the old code is no longer in the repository.

So write down what released clients send and read, and keep testing against it:

```ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invoicePage, listInvoicesInput } from './invoices.js'

// Written down when the contract was first released. Add cases, never edit them.
const releasedInputs = [{}, { status: 'open' }, { cursor: '7b0c5f0e-6c5e-4d0c-9d8b-0a4a1c1f2e3d' }]
const releasedPage = {
  items: [
    {
      id: '7b0c5f0e-6c5e-4d0c-9d8b-0a4a1c1f2e3d',
      totalCents: 1999,
      currency: 'EUR',
      issuedAt: '2026-05-01T10:00:00.000Z',
    },
  ],
  nextCursor: null,
}

test('requests from released clients are still accepted', () => {
  for (const input of releasedInputs) assert.deepEqual(listInvoicesInput.parse(input), input)
})

test('replies keep every field that released clients read', () => {
  assert.deepEqual(invoicePage.parse(releasedPage), releasedPage)
})
```

I renamed `totalCents` in the contract to see what would happen. The compiler pointed at the repository, which is easy to fix by renaming it there too. After that fix, everything compiles, and only the second test still says that open browser tabs will break.

The test is stricter than it needs to be in one case. A new required field in a reply does not hurt old clients, yet the test fails. That is a good moment to think, because the same schema may also read stored data in which the field does not exist. If replies are all it describes, add the field to the sample.

| Change | Old clients | How to release it |
| --- | --- | --- |
| New optional input | Fine | At once |
| New required input | Break | Optional first, required later |
| New field in a reply | Fine | At once |
| Field removed or renamed | Break | Add the new one, wait, remove the old one |
| New value in a reply's enum | May break | Teach clients to handle unknown values first |

The last row is often missed. A new status is only an addition for the server. For a client that validates replies or uses an exhaustive `switch`, it is a value that cannot happen.

### What to test at which level

- **Contracts and domain packages:** plain unit tests, without a server or a database. If they need one, something is in the wrong layer.
- **Repositories:** a real database engine. A mock agrees with any query you write.
- **The module:** started through NestJS with a real client, for a signed-in user, an anonymous one, and a wrong input. This finds missing exports and wiring mistakes, which no unit test sees.
- **The rules:** the two scripts above need tests too, including a case that must fail. A check that can never fail looks the same as a clean repository.

## Build only what a change can affect

With declared dependencies, tools can work out what a change touches. Turborepo needs little configuration for it:

```json
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": { "dependsOn": ["build"] }
  }
}
```

`^build` means "build what I depend on first". With that, `turbo run build --filter='...[origin/main]'` builds the packages that changed and everything that depends on them. In the example, a change in `config` selects `config`, `db` and `api`, and leaves `contracts` alone.

The package manager links the workspace. Bun, pnpm and npm all do this from a `workspaces` setting or file, and the layout does not depend on which you choose.

Three things are worth knowing before you rely on it:

- **The list of affected packages is only as good as the manifests.** A deployment that is started by hand-written folder names will miss a shared package sooner or later. Derive it from the graph.
- **A cached result must depend on everything that shaped it.** If a build reads an environment variable, name it in the configuration. Turborepo's strict mode [hides variables that are not declared](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables), which turns a wrong cache entry into a visible error.
- **Every shared package widens the effect of a change.** A new line in `contracts` rebuilds everything. That is correct, and it is one more reason to keep such packages small and stable.

For container images, [`turbo prune`](https://turborepo.dev/docs/guides/tools/docker) copies one app and only the packages it needs. A change in the web application then does not invalidate the image of the API.

Independent builds do not make releases independent. After a contract change, the API and the web application still go live at different moments, and for a while each meets the other's older version. With a [blue-green deployment](/writing/leaving-kubernetes-for-dedicated-servers#one-application-two-colours), two versions of the API even run side by side. The table above is what makes that harmless.

## When not to share

Sharing removes a duplicate and adds a dependency. Often the duplicate is cheaper.

- **Two things look alike today.** An invoice line in the API and one in a PDF may have the same fields and different reasons to change. If you join them, the first difference becomes an option, and the second becomes a flag.
- **There is one user.** Keep it in the app. Moving it later takes an hour, because every use is in the same repository.
- **The name is the only thing they have in common.** `utils`, `common` and `helpers` accept everything. Name a package after what it does, and most wrong additions become obvious.
- **It would pull a framework along.** If using a date function means installing NestJS, copy the function.
- **It crosses the line between browser and server.** Two packages are better than one with a warning in its README.

A useful question for a review: if this package changes, who has to be careful? If the answer is "everyone", it should contain very little.

## Signs of too much coupling

- A small feature regularly changes four packages.
- Shared functions have parameters that only one caller uses.
- The packages have been released together for so long that nobody remembers why they are separate.
- Nobody deletes anything from a shared package, because nobody knows who needs it.
- A test for one module has to start half of the application.

The remedy is usually to move code back into an app. It feels like a step backwards, and it is the cheapest refactoring in a monorepo.

## Where to begin

In an existing repository, I would not start by drawing the ideal structure.

1. Write down the layer of each package as it is, and run the check. The list of problems is your map.
2. Fix what crosses from server to browser first. It is a security and size problem, and not only one of taste.
3. Add the check to CI with the remaining problems listed as known. Do not allow new ones.
4. Give each package an `exports` field, and each module an index file.
5. Record what released clients send and read, before the next change to a contract.

None of this needs a new tool. Two short scripts, a few lines in each manifest and one test per contract keep most of the structure in place. What they really do is start a conversation at the right moment, which is when somebody adds the import.

## What was tested

The examples are one workspace with three packages and an API, compiled in strict mode with NestJS 12, tRPC 11, Zod 4, Drizzle and Turborepo 2. The API test used a real client and PGlite, which is PostgreSQL running inside the test process. It covered paging, filtering, another account's data, an anonymous caller, an invalid filter, a service that returns too much, and a module that asks for a private provider. Both scripts were tested with rule violations. The separate web application was not built: the client in the test ran in the same package as the API.

## References

- [Turborepo: internal packages](https://turborepo.dev/docs/core-concepts/internal-packages)
- [Turborepo: package and task graph](https://turborepo.dev/docs/core-concepts/package-and-task-graph)
- [Node.js: package entry points](https://nodejs.org/api/packages.html)
- [NestJS: modules](https://docs.nestjs.com/modules)
- [NestJS: circular dependency](https://docs.nestjs.com/fundamentals/circular-dependency)
- [tRPC: input and output validators](https://trpc.io/docs/server/validators)
- [tRPC: inferring types](https://trpc.io/docs/client/vanilla/infer-types)
- [Zod: defining schemas](https://zod.dev/api)
- [Drizzle ORM: select](https://orm.drizzle.team/docs/select)
- [Bun: workspaces](https://bun.com/docs/pm/workspaces)
