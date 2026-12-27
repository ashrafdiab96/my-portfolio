# Editorial calendar

The one schedule for the series **Engineering for Cost-Efficient SaaS**: twelve articles.
01 to 03 are released together. 04 to 12 follow one at a time, exactly 14 days apart. Dates
begin at midnight in Africa/Cairo.

- A title, slug or date changes here first, then in the article. A test compares them.
- The slug is reserved: it is the file name in `content/articles/` and the public address.
- Rules for writing and releasing are in [editorial-standards.md](editorial-standards.md).
  Scope for each phase is in [blog-expansion-handoff.md](blog-expansion-handoff.md).
- This file is public. Keep research, private figures and internal details out of it.

## Already published

These went public together, so they keep that date.

| Slug | Published |
| --- | --- |
| `building-production-ready-mcp-servers` | 2026-12-27 |
| `human-in-the-loop-ai-agents` | 2026-12-27 |
| `migrating-python-microservices-to-nestjs` | 2026-12-27 |

## Schedule

| ID | Title | Slug | Date | Phase |
| --- | --- | --- | --- | --- |
| 01 | Modernizing SaaS Infrastructure for Lower Operating Costs | `modernizing-saas-infrastructure-costs` | 2026-12-27 | 1 |
| 02 | Designing Shared Packages and Type-Safe Contracts in a NestJS Monorepo | `shared-packages-type-safe-contracts-nestjs-monorepo` | 2026-12-27 | 1 |
| 03 | Leaving Kubernetes: When Dedicated Servers Make More Sense | `leaving-kubernetes-for-dedicated-servers` | 2026-12-27 | 1 |
| 04 | Replacing Managed Background Jobs with a Self-Hosted Task Runner | `self-hosted-task-runner-for-background-jobs` | 2027-01-10 | 2 |
| 05 | Beyond AWS Cognito: Building Self-Hosted Authentication with Better Auth | `self-hosted-authentication-with-better-auth` | 2027-01-24 | 2 |
| 06 | Optimizing Video Rendering Infrastructure at Scale | `optimizing-video-rendering-infrastructure` | 2027-02-07 | 2 |
| 07 | Reducing Database and API Payloads: A Real Optimization Case Study | `reducing-database-and-api-payloads` | 2027-02-21 | 3 |
| 08 | The Hidden Cost of Observability in AI-Powered SaaS | `hidden-cost-of-observability-in-ai-saas` | 2027-03-07 | 3 |
| 09 | Build vs. Buy: Replacing Third-Party SaaS Tools with Internal Platforms | `build-vs-buy-replacing-saas-tools` | 2027-03-21 | 3 |
| 10 | Designing Cost-Efficient CI/CD Pipelines | `cost-efficient-ci-cd-pipelines` | 2027-04-04 | 4 |
| 11 | Storage Lifecycle Management for Video SaaS Platforms | `storage-lifecycle-video-saas` | 2027-04-18 | 4 |
| 12 | Building Reliable AI Products Without Uncontrolled Infrastructure Costs | `reliable-ai-products-controlled-costs` | 2027-05-02 | 4 |

## Status

Drafts are kept out of this repository until release, so "complete" means complete in the
private workspace. Update a row when its state really changes.

| ID | Main technical focus | Draft | Technical review | Employer approval | Publication |
| --- | --- | --- | --- | --- | --- |
| 01 | Finding cost drivers, and the order of a modernization | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 02 | Package boundaries, contracts and dependency direction | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 03 | Choosing between a cluster and servers, blue-green deployment | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 04 | Queues, retries, limits and scheduling on your own machines | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 05 | Sessions, account linking and moving users between providers | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 06 | Render workers, concurrency and capacity for peaks | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 07 | Query shape, payload size and request count | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 08 | Event volume, trace sampling and what to always keep | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 09 | Deciding, building and maintaining an internal tool | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 10 | Affected builds, caches, runners and safe deploys | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 11 | Retention rules, safe deletion and orphaned files | Complete | Self-reviewed, owner pending | Not requested | Not published |
| 12 | Budgets, limits and failure handling for AI workloads | Complete | Self-reviewed, owner pending | Not requested | Not published |

**Values.** Draft: not started, in progress, complete. Technical review: not started,
self-reviewed, approved. Employer approval: not requested, requested, approved. Publication:
not published, or the date it really went public.

## Releasing 04 to 12

Nothing is published by its date alone. On each date in the schedule, or later:

1. Get the owner's and the employer's approval of the final text, and record it above.
2. Follow [Releasing an article](editorial-standards.md#releasing-an-article) with that one
   slug. The reviewed text is on the local branch `private/series-final`, which is never
   pushed.
3. Merge on or after the date, so that the build shows the article. Then check the live site.

Release in order. Each article links only to earlier ones, so no link has to be postponed. If
one is late, give it its real date and leave the others as planned.

If the first release moves to another day, move every date in the schedule with it, here, in
the articles and in `tests/content.test.ts`.
