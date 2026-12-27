---
title: Build vs. Buy: Replacing Third-Party SaaS Tools with Internal Platforms
summary: When is it worth building what you could rent? A cost formula, a decision matrix and the lessons from four services a product team brought in-house.
category: Architecture
tags: Build vs. buy, SaaS, Cost optimization, Architecture, Platform engineering
editorial: 2026-11-15
published: 2026-12-27
status: published
---

A young product is mostly made of other people's products. Someone else signs your customers in, answers their messages, runs your background jobs, sends your email and stores your traces. That is how a small team can launch at all.

A few years later the same list looks different. Each tool has its own invoice, its own copy of your customers and its own idea of how things should work. Somebody opens a pricing page, compares it with the cost of a server, and says that we could build this ourselves.

Often that is true and still a bad idea. The comparison between a subscription and a server leaves out nearly everything that matters.

I have been close to this decision several times. At Minvo, the team replaced a hosted sign-in service, a hosted support tool and a hosted task service with its own, and moved AI tracing to its own server. My part differs for each. I built the authentication move together with a colleague, and worked on much of the support platform, for which a colleague wrote the original design. The task runner and the tracing server were led by a colleague.

This article is about how to make such a decision: what it costs in full, what you can gain that is not money, and how to leave a way back. All amounts are invented. I do not publish what we paid or saved, and I will not suggest that building was right in general. In at least one of the cases below, I would tell most teams to keep the subscription.

## What a subscription really buys

The feature list is the visible part. You also pay for things that are easy to forget, because they work:

- somebody is awake when it breaks
- security updates happen without a ticket
- rare cases were met by other customers first
- there is documentation that you did not write
- the skills to run it do not have to be on your team

The costs of buying have a hidden side as well:

- **Your data lives in two places.** A copy of your customers sits with the supplier, and the two drift apart.
- **The tool stops where your product starts.** It cannot see a failed export or a plan limit unless you send it there.
- **The price follows their unit.** Per seat, per event or per minute may have little to do with the value you get.
- **Their limits become your design.** A maximum size or duration shapes your code, and stays there for years.
- **Leaving gets harder every month,** as data, workflows and habits collect.

Neither list wins by itself. The point is to compare complete things with complete things.

## Total cost of ownership

For each option, add up everything you pay over a period you can honestly plan for. Three years is a common choice. One year is more realistic if your product still changes quickly. [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs) looks at the same question for servers.

```text
total cost over N months =
    build + migration + training                     once
  + N × (hosting + remaining licences)               money
  + N × (maintenance + on-call hours) × hourly cost  time
  + expected cost of failures                        risk
  + cost of leaving                                  at the end
```

Apply it to both sides. Buying also has a setup, hours of administration, failures and an exit.

The third line is where most estimates go wrong. Software that is finished still needs updates, small changes, questions answered and backups tested. If the plan says zero hours a month, the plan is wrong.

From these numbers you can work out when building pays for itself:

```ts
type Option = {
  /** Paid once: building, migrating, training. */
  upfront: number
  /** Paid every month: licences, hosting, maintenance, on-call. */
  monthly: number
}

/** Months until lower monthly costs have repaid the work, or null if they never will. */
export function breakEvenMonths(build: Option, buy: Option): number | null {
  const savedPerMonth = buy.monthly - build.monthly
  if (savedPerMonth <= 0) return null
  return Math.max(0, (build.upfront - buy.upfront) / savedPerMonth)
}
```

### A worked example

Imagine a support tool for 1,400 a month. Every number here is hypothetical, in any currency you like. Building a replacement would take 460 hours, including the migration, at 70 an hour. That is 32,200 before the first message is answered. Hosting would cost 200 a month, and maintenance 16 hours.

| Case | Own cost per month | Saved per month | Pays for itself after |
| --- | --- | --- | --- |
| Hosting only, the usual argument | 200 | 1,200 | 27 months |
| With 16 hours of maintenance | 1,320 | 80 | 403 months |
| … and 30 hours of support work saved, at 35 | 270 | 1,130 | 28 months |
| … but maintenance needs 32 hours | 1,390 | 10 | 3,220 months |

There is a lot in these four rows.

The first is how the idea is usually presented. The second is the same idea with working hours in it, and the case is gone: 33 years. The third shows what can save it. The new tool has to make somebody's work shorter, because replacing the invoice is not enough. The last row shows how thin the ice is. One wrong guess about maintenance, and the good case turns back into the bad one.

So do not present a single figure. Show what happens if the build takes twice as long, or if maintenance doubles. If the decision changes, you do not have a cost argument. You may still have another kind.

### The cost that is not in the formula

Those 460 hours could have gone into the product. If a feature waits for three months because of an internal tool, the price is whatever that feature would have brought. It cannot be calculated well, but it can be asked as a question: **what will we not do if we do this?** Put a name to it. "Nothing in particular" is a good answer. "The thing our customers keep asking for" is a reason to stop.

## When building is worth more than it costs

Martin Fowler separates software that is a [utility from software that is strategic](https://martinfowler.com/bliki/UtilityVsStrategicDichotomy.html). A utility only has to work, and nobody chooses you because of it. Strategic software makes a difference to your customers. Most tools are utilities, including many that engineers find interesting.

I look for one of these reasons, and "it is cheaper" is not among them:

1. **The tool has to know your product.** It would be clearly better with data and actions that only you have.
2. **The limits block you.** You have designed around the supplier more than once, and can name the cases.
3. **Two sources of truth cause real errors,** and synchronising them has become a job of its own.
4. **The workflow is yours.** You work in a way that no product supports, and that way is an advantage and not a habit.

If none applies, a lower price is better reached by other means: use less, change the plan, negotiate, or choose another supplier.

## Four services, four different answers

### Support: context was the product

A support platform is a good example of the first reason. A conversation often begins with several messages whose only purpose is to find out what happened. Which video? Which export? What did the screen say? The product already knows. A separate tool shows the message, while the answer sits in another database.

Our own platform can show the customer's recent activity next to the conversation. That is the feature we could not buy, and everything else in it, such as the inbox, the messenger and the help centre, is work we had to do to get there.

It is also a great deal of work, because support tools are deep. Notifications, attachments, assignment, search, email replies, permissions, an answer that arrives while somebody else is typing: each one is small, and customers notice each one when it is missing. If you do not have the first reason, buy this.

### Sign-in: possible, and rarely worth it for money

We replaced a hosted identity provider with sessions in our own database, using Better Auth, an open-source library. It removed a second list of users, and it brought sign-in into the code that depends on it.

A library changes the decision, because you are not writing the cryptography yourself. You still own the result: rate limits, account recovery, session theft, updates on the day a weakness is published. A subscription for sign-in is small next to one serious mistake. We had the third reason, two sources of truth in the middle of a larger migration. Without such a reason, I would keep the provider. The move itself, with the linking of existing accounts, is described in [Beyond AWS Cognito: Building Self-Hosted Authentication with Better Auth](/writing/self-hosted-authentication-with-better-auth).

### Background tasks: limits and duration

Hosted task services give you queues, retries, schedules and a dashboard within an hour. For most products they are the right choice for a long time.

Media work is an awkward fit. Jobs are long, and the price follows their duration. Their need for memory varies, while the machine sizes are fixed. And the team already ran servers of its own. Those three facts together made the case, and with short jobs none of them would hold.

What came back in return was a small platform to maintain: claiming jobs safely, limiting memory, recovering after a crash, and showing people what is going on. I would want to see somebody on the team who is glad to own that before starting. [Replacing Managed Background Jobs with a Self-Hosted Task Runner](/writing/self-hosted-task-runner-for-background-jobs) shows what that platform has to do.

### Observability: move it last, if at all

Moving AI traces to our own server was not decided by price. It is an open-source tool, so this was not building either, only running. That middle way deserves more attention than it gets. You keep the features and give up the service.

It adds databases, upgrades and backups, and the tool is needed most when your systems are in trouble. I wrote about the trade-offs in [The Hidden Cost of Observability in AI-Powered SaaS](/writing/hidden-cost-of-observability-in-ai-saas). In most cases, sending less data is the better first step.

## Internal platforms for AI-assisted work

There is a newer reason to build. AI agents are useful when they can reach the tools where work happens, and when a person can see and stop what they do. With separate products, every agent needs access to each of them, and each has its own rights, history and idea of approval.

Hive is the internal platform used at Minvo for this. AI agents and people share support, engineering and marketing work in it, with approval built into the workflow. I am one of its engineers, and I worked on AI workflows, integrations and its Ads Manager. What it is and what I did there is described in the [Hive case study](/work/hive).

The general lesson is about where the value lies. It is not in rebuilding a chat window or a task list. It lies in having one place for three things: which actions an agent may take, who approved an action, and what happened afterwards. If you can get those from products you already pay for, use them. If you build, start with that layer, and connect the bought tools to it. The approval part is the most important to get right, and I explain it in [Human-in-the-Loop AI Agents](/writing/human-in-the-loop-ai-agents).

AI coding tools also change the calculation, though less than people hope. They shorten the first version. They do not take over the on-call duty, the security updates or the decisions about unusual cases. In the formula above, they reduce the first line and leave the third almost untouched. In the worked example, halving the build time without any other gain still leaves a wait of more than 16 years.

## A decision matrix, with two locks

Scores help a group to talk about the same things. They also make it easy to reach the answer you wanted, by adjusting a weight. So I put two questions in front that no score can outvote:

1. **Who owns it?** A named person, with time for it, and a second one who can step in. If nobody, buy.
2. **Can we survive our worst mistake in it?** Think of a leaked session, a lost payment or a day without sign-in. If not, buy.

Then give each reason a weight and a score from 1 to 5, where 5 speaks for building:

| Criterion | Weight | Support | Sign-in | Background tasks | Email delivery |
| --- | --- | --- | --- | --- | --- |
| Needs knowledge of our product | 5 | 5 | 2 | 3 | 1 |
| Supplier's limits block us | 4 | 3 | 2 | 4 | 1 |
| We have the skills to run it | 4 | 4 | 3 | 4 | 1 |
| Harmless when it fails | 4 | 3 | 1 | 2 | 1 |
| Easy to go back | 3 | 3 | 2 | 3 | 4 |
| Cost over three years | 2 | 2 | 1 | 4 | 1 |
| **Total, out of 110** | | **78** | **42** | **72** | **31** |

These scores are illustrative. They describe an imaginary video product, not our internal assessment, and yours will differ. In this example, support and background tasks are worth a closer look. Sign-in needs a special reason. Email delivery should be bought, since reaching an inbox depends on a reputation that you cannot build in a sprint.

The total is less useful than the disagreements. If two people score the same line with 2 and 5, you have found the conversation you need. And cost has the lowest weight on purpose. It is the criterion that changes most easily, on both sides.

## The options between the two

"Build or buy" sounds like two doors. There are more, and the ones in the middle are often the best.

| Option | You keep | You give up | Good when |
| --- | --- | --- | --- |
| Use less of it | Everything | Some data or features | The bill follows your own habits |
| Buy, and wrap it | A quick start, a way out | A little flexibility | You are not sure yet |
| Buy, and extend it | The supplier's depth | Some control | The tool has a good API |
| Run open source | Data, features | The service | You already run similar systems |
| Build on a library | The hard parts, solved | Ready-made screens | The logic is close to your product |
| Build all of it | Full control | Everybody else's experience | It sets your product apart |

**Wrap it** deserves a word. Put the supplier behind a small interface of your own, written in your own terms: "send this message", "start this job". Your code then does not know who does it, and a later change touches one place. Keep the interface to what you use. An abstraction that covers every feature of every supplier is a second product.

**Connecting** is often enough as well. If the only thing missing from a support tool is context, try sending it the context first. A link from each conversation to an internal page with the customer's recent activity might give you most of the value in a week.

## Moving over without a big day

The migration is part of the price, and often the larger part. The method I trust is the gradual one that Martin Fowler named after the [strangler fig](https://martinfowler.com/bliki/StranglerFigApplication.html): new next to old, moving a little at a time, with the old one switched off at the end.

For anything with a history, such as conversations or running jobs, one rule prevents most of the confusion. **Whatever started in one system finishes there.** Only new work is sent to the new one:

```ts
import { createHash } from 'node:crypto'

type System = 'vendor' | 'internal'
type Request = { accountId: string; startedIn?: System }
type Rollout = { percent: number; internalHealthy: boolean }

/** Where a conversation lives. Once it has started somewhere, it stays there. */
export function chooseSystem({ accountId, startedIn }: Request, rollout: Rollout): System {
  if (startedIn) return startedIn
  if (!rollout.internalHealthy) return 'vendor'

  const bucket = createHash('sha256').update(`support:${accountId}`).digest().readUInt32BE(0) % 100
  return bucket < rollout.percent ? 'internal' : 'vendor'
}
```

The choice depends on the account and not on chance, so a customer does not meet a different tool on every visit. Raising the percentage only adds accounts, and nobody is moved back. If the new system is unwell, new conversations go to the supplier.

The code decides only where something begins. Store the answer with the conversation in the same step, or two requests at the same moment may disagree. An existing conversation cannot switch when its system fails, so that system still needs its own recovery plan.

The rest of the plan is less technical:

- **Export early.** Try it before you decide. The format, the attachments and the missing parts tell you how hard leaving will be. Rules and automations often cannot be exported at all, so write them down while you can still see them.
- **Reduce the scope.** Ask people which features they use, and look at what they did last week. The two lists differ.
- **Run both for a fixed time.** Plan the double cost, and set an end date. Without one, you will pay for two systems for years.
- **Keep the fallback alive.** An account with the supplier is a real way back only if somebody tests it. Decide on which day it closes.
- **Watch dates in the future.** Scheduled work exists in the old system and must be cancelled there before it is created in the new one. Otherwise it happens twice.

The method for comparing old and new behaviour is described in [Migrating Five Python Microservices into a NestJS Monorepo](/writing/migrating-python-microservices-to-nestjs).

## The day after

An internal tool has users, and they are colleagues who cannot choose another one. It deserves what you would expect from a supplier: a place to report problems, an owner who answers, a short guide, and an honest list of what it does not do.

These duties are now yours, and it is worth writing a name next to each:

| Duty | Question to answer before launch |
| --- | --- |
| Availability | Who notices when it is down, and how do people work until it is back? |
| Security | Who reads the security notices for its dependencies, and how quickly must they act? |
| Access | Who may see what, and who removes access when somebody leaves? |
| Data | Is it backed up, has a restore been tried, and can a customer's data be deleted? |
| Change | Who decides what is added, and who says no? |
| Knowledge | Can a second person repair it with only the documentation? |

Google's reliability engineers have a word for repeated manual work that grows with a service and leaves nothing lasting behind: [toil](https://sre.google/sre-book/eliminating-toil/). Measure it for your internal tools from the first month. If it keeps growing, the estimate was wrong, and it is better to know early.

Watch for the signs that building was a mistake: the same small requests wait for months, only one person dares to change it, or people quietly keep a spreadsheet beside it. Going back to a bought product is then not a defeat. The formula works in that direction too, and the hours already spent do not belong in it.

## How to know whether it worked

Write down before the start what should be better, and by how much. For a support tool, that could be the messages needed before the problem is understood, or the time to a solution. For a task runner, the jobs that fail because of a limit. Then look again after three months and after a year, with the hours of maintenance beside it.

If the only measure is the cancelled invoice, the project will always look like a success. The invoice is gone, and the hours are spread over people whose salaries nobody compares.

This is also why I do not state a saving for Minvo. The team gave up some subscriptions and took on work. Without a full comparison of both, over the same period, a figure would describe only the pleasant half.

## A short version for the meeting

1. What does the tool cost us in full, including our own hours?
2. Have we tried to use less of it, or to connect it better?
3. Which of the four reasons applies, and can we show an example from last month?
4. What will we not do if we build this?
5. Who owns it in two years?
6. What happens if it takes twice as long?
7. How do we go back, and until when?

If the answers are good, build the smallest version that delivers the one thing you could not buy. If they are vague, renew for a year, wrap the supplier behind your own interface, and ask again with better numbers.

Most tools should be bought. That leaves your team free to build the few that nobody else could make for you.

The code was type-checked in strict mode and tested with invented data, including costs that never pay back, 10,000 accounts, a growing percentage, an unhealthy system and conversations that had already started. The amounts in the worked example come from running it.

## References

- [Martin Fowler: Utility vs Strategic Dichotomy](https://martinfowler.com/bliki/UtilityVsStrategicDichotomy.html)
- [Martin Fowler: Strangler Fig](https://martinfowler.com/bliki/StranglerFigApplication.html)
- [Google SRE book: Eliminating Toil](https://sre.google/sre-book/eliminating-toil/)
- [OWASP: Authentication cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [FinOps Foundation: unit economics](https://www.finops.org/framework/capabilities/unit-economics/)
