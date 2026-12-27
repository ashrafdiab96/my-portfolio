---
title: Designing Human-in-the-Loop Workflows for AI Agents
summary: An approval button is not a safeguard if people learn to press it without looking. How to decide what needs approval, and build it so the decision holds.
category: AI Engineering
tags: AI agents, Human-in-the-loop, Workflow design, Security
published: 2026-12-13
status: draft
---

"A human approves it" is the standard answer to the question of agent safety. It is a good answer only if the person sees what they are approving, has time to think about it, and gets exactly what they approved. Many approval steps fail at least one of those.

I have built approval workflows for AI-generated advertising, where hooks, scripts, narration and audio are reviewed before any video is generated. Creative work and ad budgets make the trade-offs easy to see. The code below is written for this article.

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

An approval has to be tied to exact content. Hash it when it is shown, store the hash with the decision, and check again just before acting.

```ts
import { createHash } from 'node:crypto'

type Approval = {
  artifactId: string
  contentHash: string
  decision: 'approved' | 'rejected'
  decidedBy: string
  decidedAt: Date
}

const hashOf = (content: string) => createHash('sha256').update(content).digest('hex')

function assertApproved(artifact: { id: string; content: string }, approval?: Approval) {
  const valid =
    approval?.decision === 'approved' &&
    approval.artifactId === artifact.id &&
    approval.contentHash === hashOf(artifact.content)

  if (!valid) throw new Error('This version has not been approved')
}
```

Include everything that affects the outcome. For an ad, that means the budget, audience and destination as well as the text. Approving a script at 50 a day should not cover the same script at 500.

## Treat waiting as a state

An approval can take thirty seconds or three days. If the workflow is a function waiting for an answer, a deployment loses it.

Save the state, stop, and let the decision start the next step. The transition also has to be safe when two people click at once:

```ts
const [updated] = await db
  .update(reviews)
  .set({ status: 'approved', decidedBy: userId, decidedAt: new Date() })
  .where(
    and(
      eq(reviews.id, reviewId),
      eq(reviews.status, 'pending'),
      eq(reviews.contentHash, shownHash),
    ),
  )
  .returning()

if (!updated) throw new Error('This item has changed or was already decided')
```

The conditions in the `where` clause do the work. Only one update can move the row out of `pending`, and only if the content is what the reviewer saw.

Decide what silence means as well. A pending item should expire, and expiry should mean "no". An approval given on Friday for a time-limited offer may be wrong by Monday.

## Design the review for the reviewer

The quality of the decision depends on the screen. A useful review shows:

- the exact content that will be used, not a summary of it
- what will happen on approval, including where and at what cost
- what changed since the last version
- anything the automated rules were unsure about

Give people more than two options. If the only choices are approve and reject, someone who wants to change one word will approve something slightly wrong. Let them edit, and treat the edit as a new version. Ask for a short reason on rejection, too, since it is the most useful feedback the generation step can get.

## Enforce it outside the model

A prompt that says "always ask before publishing" is a request. Content the agent reads can contradict it, and one day the model will follow the content.

The rule belongs in the code that performs the action. The publishing function requires a valid approval and refuses without one, whoever is calling. The agent should not have a tool that approves its own work, and its credentials should not allow it to publish directly. If it can go around the checkpoint, the checkpoint is decoration.

Hard limits sit under the approval, for the day the person makes a mistake too. A maximum budget should hold even when someone approves more by accident.

## Check that people are still deciding

Once a workflow is live, look at how it is used:

- **Approval rate.** If almost everything is approved, the step may be unnecessary, or nobody is reading.
- **Time to decide.** A two-second review of a sixty-second script did not happen.
- **Problems after approval.** These show what the review screen fails to reveal.

A step that is always approved, for actions that can be undone, is a candidate for removal. Taking out checkpoints that do nothing is part of keeping the others meaningful.

## Takeaways

1. Ask for approval based on consequence, not on model confidence.
2. Review early, while changes are cheap.
3. Tie each approval to an exact version, and check it again before acting.
4. Store waiting as state, and let silence mean no.
5. Enforce the rule in code the model cannot change.
