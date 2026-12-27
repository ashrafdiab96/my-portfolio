---
title: Building Production-Ready MCP Servers for SaaS Applications
summary: An MCP server is a public API whose caller improvises. Here is how I think about tool design, tenancy, retries and errors when the client is a language model.
category: AI Engineering
tags: MCP, AI agents, API design, Security, TypeScript
editorial: 2026-07-12
published: 2026-12-27
status: published
---

A demo MCP server takes an afternoon. You wrap a few endpoints as tools, connect an assistant, and it works. The difficulty starts when the server belongs to a SaaS product with paying customers, because the client is now a language model acting for someone who may not be watching.

I have built MCP servers for two production SaaS products, Minvo and Storytime. This article covers the design questions that matter when you do that. The code is generic and written for this article. It is not from either product. It was run against version 2.6 of the MCP TypeScript SDK and a PostgreSQL-compatible database.

## What changes when a model is the client

A normal API client is code. Someone read the documentation, wrote the calls and tested them. A model reads your tool descriptions at run time and decides what to do next, and that changes three assumptions.

- **The description is the interface.** Parameter names and descriptions are most of what the model knows. Ambiguity turns into wrong calls.
- **Retries are normal.** A model that gets an unclear result will often try again with slightly different arguments.
- **Input may be hostile.** The model may have just read a web page or a document that contains instructions. A tool call can be well formed, authenticated and still not what the user wanted.

None of this requires new security theory. It does mean the server cannot rely on the caller being careful.

## Design tools around tasks

The quickest way to build a server is to expose every REST endpoint as a tool. It is also the most common mistake. Endpoints are shaped for developers composing requests, and a model given forty of them has to work out the composition by itself, on every request.

Start from what a user would ask for. "Send this report to finance on Friday" is a task. In a REST API it might be four calls: find the report, find the recipient list, create a delivery, set a schedule. As a tool it should be one or two.

| Question | Endpoint-shaped tools | Task-shaped tools |
| --- | --- | --- |
| Number of tools | Many | Few |
| Who handles sequencing | The model | Your code |
| Partial failure | The model has to notice | Handled in one place |
| Flexibility | High | Limited to supported tasks |

The last row is the real cost. Task-shaped tools cannot do things you did not think of. For a product with customers' data behind it, I consider that a reasonable trade.

## Take identity from the token, never from the arguments

The most serious bug available to you looks harmless:

```ts
// Do not do this: the model chooses whose data to read.
inputSchema: z.object({
  workspaceId: z.string(),
  reportId: z.string(),
})
```

If `workspaceId` is an argument, the model supplies it, and the model can be persuaded. The tenant has to come from the verified token on the request.

That covers identity. It does not finish the job, because every other id in the input still comes from the model. In a scheduling tool there are two: the report, and the list of people who will receive it. Checking the report and forgetting the list is an easy mistake, and a costly one, since it lets one customer send mail to another customer's recipients. Each id needs its own lookup, scoped by workspace.

Here is the whole tool. The handler identifies the caller, checks permission and translates errors. The rules live in a service, so they hold for the REST API and the background worker too.

```ts
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'

server.registerTool(
  'schedule_report',
  {
    description:
      'Schedule a finished report for delivery. Call list_reports and list_recipients first to get the ids.',
    inputSchema: z.object({
      reportId: z.string().max(64),
      listId: z.string().max(64),
      sendAt: z.iso.datetime().describe('UTC time, between 5 minutes and 90 days from now'),
      requestId: z.uuid().describe('New for each delivery. Reuse it only to retry the same one'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  },
  async (input, ctx) => {
    const caller = ctx.http?.authInfo
    if (!caller) return toolError('You are not signed in.')

    // The user and workspace come from the verified token, never from the input.
    const member = await memberFor(caller)
    if (!member || member.role === 'viewer' || !caller.scopes.includes('deliveries:write')) {
      return toolError('You do not have permission to schedule deliveries. Retrying will not help.')
    }

    try {
      const delivery = await scheduleDelivery(member.workspaceId, input)
      return {
        content: [
          {
            type: 'text',
            text: `Scheduled for ${delivery.sendAt.toISOString()}. Delivery id: ${delivery.id}`,
          },
        ],
      }
    } catch (error) {
      if (error instanceof UserError) return toolError(error.message)
      const reference = crypto.randomUUID()
      console.error({ reference, error })
      return toolError(`Something went wrong on our side. Reference: ${reference}`)
    }
  },
)
```

Three things in this handler are easy to miss.

- **Authentication happens before it.** The HTTP layer has to verify the token, including that it was issued for this server, before `authInfo` means anything. The MCP specification requires that audience check, and forbids passing the token on to another API.
- **Permission is separate from identity.** A viewer in the right workspace still may not schedule anything, and neither may a token without the scope.
- **The schema checks shape, not rights.** Zod confirms that `listId` is a string. Only a query can confirm whose list it is.

The annotations help a client decide when to ask the user for confirmation. They are hints. The specification tells clients not to trust them from an unknown server, and your own server should not depend on them either.

```flow
What happens between a tool call and a change in the product.
Client: AI assistant
Identity: !Token verified | !Workspace resolved
Request: !Input validated | !Permission checked | !Ownership of every id
Action: Product service
Record: Audit log | Tool result
```

## Make retries safe

Suppose a tool schedules a delivery and the response is lost on the way back. The model sees a failure and calls again. Without protection, the recipients get the report twice.

Read tools can be repeated freely. Write tools need an idempotency key, which is the `requestId` above. The server stores it under a unique constraint, and a second call with the same key returns the first outcome.

```ts
import { createHash } from 'node:crypto'

const MIN_LEAD_MS = 5 * 60_000
const MAX_LEAD_MS = 90 * 24 * 60 * 60_000

class UserError extends Error {}

type ScheduleInput = { reportId: string; listId: string; sendAt: string; requestId: string }

async function scheduleDelivery(workspaceId: string, input: ScheduleInput) {
  const { requestId, ...request } = input
  const requestHash = createHash('sha256')
    .update(JSON.stringify([request.reportId, request.listId, request.sendAt]))
    .digest('hex')

  // A retry returns the first outcome, even if the rules below would now refuse it.
  const earlier = await findByRequestId(workspaceId, requestId)
  if (earlier) return sameRequest(earlier, requestHash)

  const sendAt = new Date(request.sendAt)
  const lead = sendAt.getTime() - Date.now()
  if (lead < MIN_LEAD_MS || lead > MAX_LEAD_MS) {
    throw new UserError(
      `sendAt must be between 5 minutes and 90 days from now. It is ${new Date().toISOString()}.`,
    )
  }

  const [report] = await db
    .select()
    .from(reports)
    .where(and(eq(reports.id, request.reportId), eq(reports.workspaceId, workspaceId)))
  if (!report) throw new UserError('No report with that id. Call list_reports to see valid ids.')
  if (report.status !== 'finished') throw new UserError('That report is not finished yet.')

  const [list] = await db
    .select()
    .from(recipientLists)
    .where(and(eq(recipientLists.id, request.listId), eq(recipientLists.workspaceId, workspaceId)))
  if (!list) throw new UserError('No recipient list with that id. Call list_recipients.')

  const [created] = await db
    .insert(deliveries)
    .values({ workspaceId, requestId, requestHash, reportId: report.id, listId: list.id, sendAt })
    .onConflictDoNothing({ target: [deliveries.workspaceId, deliveries.requestId] })
    .returning()
  if (created) return created

  // Another call with the same key won the race.
  const winner = await findByRequestId(workspaceId, requestId)
  if (!winner) throw new Error('Delivery vanished after a conflict')
  return sameRequest(winner, requestHash)
}

async function findByRequestId(workspaceId: string, requestId: string) {
  const [row] = await db
    .select()
    .from(deliveries)
    .where(and(eq(deliveries.workspaceId, workspaceId), eq(deliveries.requestId, requestId)))
  return row
}

function sameRequest(row: typeof deliveries.$inferSelect, requestHash: string) {
  if (row.requestHash === requestHash) return row
  throw new UserError('This requestId was already used for a different delivery. Use a new one.')
}
```

The order of the steps matters, and so do a few details:

- **The key is looked up first.** Suppose the first call was accepted six minutes ahead of time and the retry arrives two minutes later. The time rule would now refuse it, although the delivery exists. A retry should get the original answer.
- **The database settles the race.** Two simultaneous calls can both find no earlier row. The unique constraint on workspace and request id lets one insert through, and the other reads the winner.
- **The same key with different input is an error.** Returning the first delivery for a different request would tell the model that something happened when it did not. That is why the hash is stored.
- **The time limits run on the server.** The description tells the model about them. The check enforces them.

One weakness remains: a model may generate a fresh key when it retries. For actions with real consequences, add a natural check as well, such as refusing an identical delivery to the same list within a few minutes.

### The part a database cannot do

A unique row prevents a second delivery record. It does not prevent a second email. If a worker sends the message and crashes before saving that fact, it will send again when it restarts.

No transaction covers both your database and someone else's API. What works is to save the delivery first, send from a worker, and pass the delivery id to the provider as its idempotency key if it supports one. If it does not, decide which failure you prefer, a duplicate or a gap, and write that decision down. A timeout means "unknown", so look up the result before trying again.

## Write errors the model can act on

A stack trace is useless to a model and possibly useful to an attacker. A bare "Error 400" is useless to both. A good tool error says what was wrong and what to do about it:

> sendAt must be at least five minutes in the future. The current time is 14:02 UTC.

Given that message, a model will usually correct itself on the next call. MCP supports this directly: a result with `isError: true` goes back to the model as something it can read and recover from. The SDK does the same when the input fails the schema, so descriptions and limits in the schema become error messages for free.

In the service above, `UserError` marks messages that are safe to show. Anything else is unexpected, and the caller only sees a reference.

There are two exceptions. Do not invite a retry when retrying cannot help, as with a missing permission or an exhausted quota. Say plainly that the action is not possible, or you will watch the model try six variations of it. And keep internal detail out: log the full error on your side with a reference, and return only the reference.

A report that belongs to someone else and a report that does not exist also produce the same message. The model does not need to know the difference, and telling it would confirm that the other record exists.

## Decide which actions need a person

Some clients ask the user before running a tool. That is useful, and you do not control it. For actions that spend money, publish something or delete data, put the confirmation in your own product: the tool creates a draft or a pending request, and the user approves it where they can see what it will do.

This makes the tool less impressive in a demo. It also means that the worst outcome of a manipulated model is a draft nobody approves.

## Limits and visibility

A model in a loop can generate more traffic than a person ever would. Rate limits should apply per user and per tool, because listing reports and generating a large export cost very different amounts. Bound the output too: a list tool without pagination can fill the model's context with data nobody asked for.

Log each call with the user, tool, outcome and duration. Treat arguments as customer data and redact accordingly. When a user says "the assistant did something strange", this log is the only way to find out what happened.

## When not to build one

If your product has no users working through an AI assistant, an MCP server is a second public interface to secure and maintain for no benefit. A well-documented REST API may be enough. MCP is worth it when users want your product to take part in work they are already doing in an assistant.

## What to test

The tests that matter most are the ones where the tool should refuse:

- a report or a recipient list from another workspace
- a user without permission, and a token without the scope
- the same key sent several times at once, which must create one delivery
- the same key with different input
- a time in the past, a time that is too close, and a string that is not a time

The code in this article was run through these cases. The recipient list is the one worth writing first, because nothing else in the system will notice when it is missing.

## Checklist

1. Tools describe tasks, and there are few of them.
2. Tenant and user come from the token, and every id in the input is checked against them.
3. Every write accepts an idempotency key, enforced by the database and passed on to outside services.
4. Errors explain the next step and leak nothing.
5. Consequential actions wait for a person, inside your product.
6. Limits apply per user and per tool, and every call is logged.

## References

- [MCP specification: tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP specification: authorization security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [MCP TypeScript SDK: tools](https://ts.sdk.modelcontextprotocol.io/v2/servers/tools)
- [PostgreSQL: INSERT and ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html)
- [Stripe: idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [OWASP: prompt injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
