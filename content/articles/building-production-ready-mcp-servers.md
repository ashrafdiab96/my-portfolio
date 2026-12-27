---
title: Building Production-Ready MCP Servers for SaaS Applications
summary: An MCP server is a public API whose caller improvises. Here is how I think about tool design, tenancy, retries and errors when the client is a language model.
category: AI Engineering
tags: MCP, AI agents, API design, Security
published: 2026-12-27
status: draft
---

A demo MCP server takes an afternoon. You wrap a few endpoints as tools, connect an assistant, and it works. The difficulty starts when the server belongs to a SaaS product with paying customers, because the client is now a language model acting for someone who may not be watching.

I have built MCP servers for two production SaaS products, Minvo and Storytime. This article covers the design questions that matter when you do that. The code is generic and written for this article; it is not from either product.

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

If `workspaceId` is an argument, the model supplies it, and the model can be persuaded. The tenant has to come from the verified token on the request, and the lookup has to be scoped by it.

```ts
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'

server.registerTool(
  'schedule_report',
  {
    description:
      'Schedule a finished report for delivery. Call list_recipients first to get a listId.',
    inputSchema: z.object({
      reportId: z.string(),
      listId: z.string(),
      sendAt: z.iso.datetime().describe('UTC time, at least five minutes from now'),
      requestId: z.uuid().describe('Reuse the same value when retrying this request'),
    }),
  },
  async (input, ctx) => {
    const caller = ctx.http?.authInfo
    if (!caller) return toolError('You are not signed in.')

    // workspaceFor() maps the verified token to exactly one tenant.
    const workspace = await workspaceFor(caller)
    const report = await reports.find({ id: input.reportId, workspaceId: workspace.id })
    if (!report) return toolError('No report with that id. Call list_reports to see valid ids.')

    const delivery = await deliveries.schedule({ workspace, report, ...input })
    return {
      content: [{ type: 'text', text: `Scheduled for ${delivery.sendAt}. Delivery id: ${delivery.id}` }],
    }
  },
)
```

A report that belongs to someone else and a report that does not exist produce the same message. The model does not need to know the difference, and telling it would confirm that the other record exists.

```flow
What happens between a tool call and a change in the product.
Client: AI assistant
Identity: !Token verified | !Tenant resolved
Request: !Input validated | !Permission checked
Action: Product service
Record: Audit log | Tool result
```

## Make retries safe

Suppose a tool schedules a delivery and the response is lost on the way back. The model sees a failure and calls again. Without protection, the recipients get the report twice.

Read tools can be repeated freely. Write tools need an idempotency key, which is the `requestId` above. The server stores it with the result under a unique constraint, and a second call with the same key returns the first outcome.

```ts
async function schedule(input: ScheduleInput) {
  const [created] = await db
    .insert(deliveries)
    .values(input)
    .onConflictDoNothing({ target: [deliveries.workspaceId, deliveries.requestId] })
    .returning()

  return created ?? findByRequestId(input.workspaceId, input.requestId)
}
```

Let the database enforce this. Checking first and inserting afterwards leaves a gap that two simultaneous calls can both pass through.

One weakness remains: a model may generate a fresh key when it retries. For actions with real consequences, add a natural check as well, such as refusing an identical delivery to the same list within a few minutes.

## Write errors the model can act on

A stack trace is useless to a model and possibly useful to an attacker. A bare "Error 400" is useless to both. A good tool error says what was wrong and what to do about it:

> sendAt must be at least five minutes in the future. The current time is 14:02 UTC.

Given that message, a model will usually correct itself on the next call. The MCP TypeScript SDK supports this directly: a result with `isError: true` goes back to the model as something it can read and recover from.

There are two exceptions. Do not invite a retry when retrying cannot help, as with a missing permission or an exhausted quota. Say plainly that the action is not possible, or you will watch the model try six variations of it. And keep internal detail out: log the full error on your side with a correlation id, and return only the id.

## Decide which actions need a person

Some clients ask the user before running a tool. That is useful, and you do not control it. For actions that spend money, publish something or delete data, put the confirmation in your own product: the tool creates a draft or a pending request, and the user approves it where they can see what it will do.

This makes the tool less impressive in a demo. It also means that the worst outcome of a manipulated model is a draft nobody approves.

## Limits and visibility

A model in a loop can generate more traffic than a person ever would. Rate limits should apply per user and per tool, because listing reports and generating a large export cost very different amounts. Bound the output too: a list tool without pagination can fill the model's context with data nobody asked for.

Log each call with the user, tool, outcome and duration. Treat arguments as customer data and redact accordingly. When a user says "the assistant did something strange", this log is the only way to find out what happened.

## When not to build one

If your product has no users working through an AI assistant, an MCP server is a second public interface to secure and maintain for no benefit. A well-documented REST API may be enough. MCP is worth it when users want your product to take part in work they are already doing in an assistant.

## Checklist

1. Tools describe tasks, and there are few of them.
2. Tenant and user come from the token, never from arguments.
3. Every write accepts an idempotency key, enforced by the database.
4. Errors explain the next step and leak nothing.
5. Consequential actions wait for a person, inside your product.
6. Limits apply per user and per tool, and every call is logged.
