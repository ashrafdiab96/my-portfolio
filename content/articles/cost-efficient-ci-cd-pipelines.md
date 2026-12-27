---
title: Designing Cost-Efficient CI/CD Pipelines
summary: The cheapest build is the one you can prove you already have. How to decide what to build, where to build it, and how to keep the build machine away from production.
category: Engineering Practice
tags: CI/CD, Docker, GitHub Actions, Deployment, Cost optimization
editorial: 2026-11-29
published: 2026-12-27
status: published
---

A pipeline is easy to make faster and hard to make cheaper, because the two are not the same thing. More machines make it faster. Making it cheaper means finding out which of its work was needed, and most pipelines cannot answer that. They rebuild an image because somebody pushed, not because the image would be different.

At Minvo, colleagues reworked how the product is built and released during 2026. I am one of the engineers whose merges run through that pipeline, and I write about it from that side.

This article is about the decisions behind such a pipeline: what to build, where, with which cache, and what a build machine must never be able to reach. The examples are written for this article and use an invented product. They do not show Minvo's workflows or machines.

## Where the money goes

The invoice for build minutes is the visible part. It is rarely the largest.

| Cost | How it shows up | What drives it |
| --- | --- | --- |
| Build minutes | On the invoice | Pushes, multiplied by duration |
| Cold starts | A slow first minute, every time | Machines that begin empty |
| Repeated work | Nowhere | The same content built again |
| Storage | On the invoice, growing | Artifacts, caches and images nobody deletes |
| Waiting | In the team's day | Queues, and slow feedback |
| Contention | As a slow product | Builds that share a machine with it |

The third row is the one to attack first, since removing work improves every other row. The fifth is the one to weigh most. Ten engineers who wait ten minutes for a merge, five times a day, lose more than most build invoices.

Before changing anything, write down four numbers for a normal week: runs, minutes per run, the share of runs whose result differed from the one before, and the time from merge to production. The third number usually surprises people.

## Build only what is different

Three things often trigger a build that produces nothing new. The same commit reaches two branches. A change touches documentation or another application. A merge is reverted, and yesterday's image is built again from yesterday's source.

The usual answer in a monorepo is a path filter. The workflow lists the folders that matter and runs only when one of them changes. It works, and it has two failure modes that look like success:

- **The list goes stale.** Someone adds a shared package, and the API starts to import it. Nobody adds it to the filter. A fix in that package merges, every check is green, and nothing is deployed.
- **The comparison looks at one push.** If the deployment for the previous push was skipped or failed, the next push does not mention those files. The change is on the main branch and never reaches production.

Both come from asking "what changed?" when the real question is "do I already have an image for this source?". Git can answer the second one. Every folder in a commit has a hash of its complete content, so an image can be named after the folders that go into it.

```ts
// scripts/image-key.mts    Usage: node scripts/image-key.mts apps/api
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

type Manifest = {
  name: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

/** Files outside any package that can change the result. Add .npmrc if you have one. */
const SHARED = ['package.json', 'package-lock.json', 'turbo.json', 'Dockerfile', '.dockerignore']

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()

/** The folder of an app and of every workspace package it needs, directly or not. */
export function folderClosure(app: string, manifests: Map<string, Manifest>): string[] {
  const folderOf = new Map([...manifests].map(([folder, { name }]) => [name, folder]))
  const seen = new Set<string>()
  const visit = (folder: string) => {
    if (seen.has(folder)) return
    const manifest = manifests.get(folder)
    if (!manifest) throw new Error(`No package.json in ${folder}`)
    seen.add(folder)
    // Every kind counts. Development dependencies include the build tools.
    const needs = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.optionalDependencies,
      ...manifest.peerDependencies,
    }
    for (const name of Object.keys(needs)) {
      const dependency = folderOf.get(name)
      if (dependency) visit(dependency)
    }
  }
  visit(app)
  return [...seen].sort()
}

export function imageKey(app: string): string {
  const files = git('ls-files', ':(glob)apps/*/package.json', ':(glob)packages/*/package.json')
  const manifests = new Map(
    files.split('\n').map((file) => [
      file.replace(/\/package\.json$/, ''),
      JSON.parse(git('show', `HEAD:${file}`)) as Manifest,
    ]),
  )
  // Fails if a shared file is missing, which is better than a key that ignores it.
  const inputs = [...folderClosure(app, manifests), ...SHARED].map(
    (path) => `${path} ${git('rev-parse', `HEAD:${path}`)}`,
  )
  return createHash('sha256').update([app, ...inputs].join('\n')).digest('hex').slice(0, 20)
}

if (import.meta.main) console.log(imageKey(process.argv[2]))
```

The list of folders comes from the `package.json` files, so a new dependency is included the moment it is declared. The key does not depend on history. A revert returns to the old key, and the old image is still there. A push that was skipped does not matter, since the next run compares content and not pushes.

There are limits. The key knows only what is in the repository. If the build reads a variable, that value belongs in the key. If the base image receives a security update, the key stays the same, so the workflow below also builds once a week without looking at the key or the cache. The lockfile is shared, so any dependency update rebuilds every app. That is wasteful and safe, and I would leave it that way until it hurts.

For checks on pull requests, use the monorepo tool. Turborepo's [`--affected`](https://turborepo.dev/docs/reference/run) runs tasks for changed packages and for whatever depends on them. It needs history to compare with. In a shallow clone it considers every package changed, which is safe and saves nothing.

One trap concerns required checks. If a path filter skips a whole workflow, GitHub leaves its checks [pending, and a pull request that requires them cannot merge](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). Let the workflow always start, and decide inside it that there is nothing to do.

## Give the builder less to read

A build is as cacheable as its first changed layer. In a monorepo, `COPY . .` puts everything in one layer, so a new sentence in the landing page invalidates the API.

`turbo prune` writes a reduced copy of the repository that contains one app and the packages it needs. With `--docker` it writes two folders, one with only the manifests and one with the source:

```dockerfile
# syntax=docker/dockerfile:1
FROM node:24-slim AS build
WORKDIR /repo

# Changes only when a dependency changes.
COPY out/json/ .
RUN --mount=type=cache,target=/root/.npm npm ci

# Changes with the code.
COPY out/full/ .
RUN npx turbo run build --filter=api && npm prune --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo ./
USER node
CMD ["node", "apps/api/dist/server.js"]
```

This has a second benefit that matters more than speed. The builder can see only the pruned copy. If the API imports a file from a package it never declared, the build fails, instead of producing an image whose key knows nothing about that file.

Two details are easy to get wrong. A token for a private registry must not be a build argument, because [arguments persist in the image](https://docs.docker.com/build/building/secrets/). Mount it as a secret for the one command that needs it. And the final stage above copies the whole workspace to stay short. A bundler, or a copy of selected folders, gives a smaller image, and every deployment and every rollback has to pull it.

## Four caches that are not the same

"Turn on caching" hides a choice. Each of these solves a different problem, and has a different way to cost money.

| Cache | Saves | Survives a new machine | Watch for |
| --- | --- | --- | --- |
| Package downloads | Downloading | If the CI service stores it | Restoring can take longer than downloading |
| Local image layers | Rebuilding layers | No | Fills the disk |
| Registry image layers | Rebuilding layers | Yes | Storage, and time to transfer |
| Task results | Compiling and testing | With a remote store | Results that depend on something undeclared |

For image layers in a registry, the default exports only the layers of the final image. In a build with several stages the slow work is in the earlier ones, so it needs [`mode=max`](https://docs.docker.com/build/cache/backends/registry/). And a cache mount, such as the one for npm above, is not part of the exported layers at all. On a machine that starts empty it is empty every time, and only the layer above it helps.

That is the case for a machine that stays. It has the last build's layers on its own disk, with nothing to download first. It is also the source of the next problem, because nothing on that disk ever leaves by itself.

Read the hit rate now and then. A cache that is written on every run and rarely used is a cost with a reassuring name.

## Where should the build run?

| | Hosted runner | Your own machine |
| --- | --- | --- |
| Starts | Clean, every time | As the last job left it |
| Price | Per minute, above an allowance | Fixed, used or not |
| Cache | Transferred each run | On the disk |
| Isolation between jobs | A new machine | Whatever you build |
| Parallel jobs | Many | As many as fit |
| Patching, disk, outages | Theirs | Yours |

At the time of writing, GitHub's documentation lists [self-hosted runners as free to use](https://docs.github.com/en/billing/concepts/product-billing/github-actions). That is a price and not a law of nature, so do not build a plan that fails if it changes. The machine is not free either, and neither are the hours spent on it. An invented comparison:

| Per month | Hosted | Own machine |
| --- | --- | --- |
| Minutes or machine | 6,000 minutes at 0.01 = 60 | 80 |
| Care, at 60 an hour | 0 | 3 hours = 180 |
| Total | 60 | 260 |

Here the own machine loses clearly. It starts to make sense when builds are heavy and frequent, when a warm cache turns ten minutes into two, or when you already run a machine with spare capacity and somebody who looks after it. If none of that is true, stay hosted. Fix the repeated builds first, and there may be nothing left to optimise.

The two mix well. Checks on pull requests can stay on hosted runners, where a clean machine is an advantage, while image builds run where the cache is.

## A runner is a door

A self-hosted runner executes whatever the workflow tells it to. The workflow is a file in the repository, so anyone who can change it, or change a script it calls, can run commands on your machine. GitHub's advice is that self-hosted runners should [almost never be used for public repositories](https://docs.github.com/en/actions/reference/security/secure-use), and to be careful with private ones.

The rules I would insist on:

- **Building and deploying are different jobs on different runners.** The build runs code from the repository and from every package it installs. It should hold no key to production.
- **The deployment runs no code from the repository.** It calls a script that is already on the machine and gives it an image address. A change to that script goes through a different door.
- **Only the main branch reaches the release runner.** The rule above is not enough by itself, because the workflow file is code from the repository too. Anyone who can push a branch can push a workflow that asks for that runner and leaves out the environment. Where your plan offers [runner groups](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/manage-access) limited to one workflow, use them. Where it does not, the host has to verify where an image came from, for example with a signature that only the workflow on the main branch can make.
- **The least permission per job.** Start from `permissions: {}` and add what the job needs.
- **Pin actions to a full commit hash.** A tag can be moved to different code later.
- **Assume the last job left something behind.** Use a container or a fresh directory per job, and an account that cannot administer the machine. Access to the Docker socket is, in practice, administrator access.

A temporary runner that is destroyed after each job removes the last problem. It needs memory and disk of its own, and it gives up part of the warm cache. That is a trade to measure on your hardware, not a rule.

## Keep builds away from production

A build uses every core it finds, for a few minutes, at a moment nobody chose. On the machine that runs the database, that moment becomes slow queries. The disk is worse. Layers and caches grow quietly, and a database that cannot write stops.

So the machine that serves customers should pull finished images and do nothing else. If you have only one machine, limits help. Give the builder a ceiling for processor and memory, a lower priority for disk access, and a cap on its cache. They reduce the harm, and they do not remove it, because the disk is still shared.

The same thought applies to the hosting provider's builders. A platform such as Vercel builds on every push by default, including pushes to branches nobody will open. If you have a build machine already, it can produce the output, and the platform only serves it:

```bash
vercel pull --yes --environment=production
vercel build --prod
vercel deploy --prebuilt --prod
```

Know what you give up. With [`--prebuilt`](https://vercel.com/docs/cli/deploy), Vercel's system environment variables are missing while the build runs, so a framework that reads them can behave differently. Secrets that the platform stores as write-only may not be readable by your build, so check that every variable has a real value before you build. The pulled settings contain credentials, so delete them when the job ends, including when it is cancelled. And automatic previews are gone unless you create them. If reviewers use previews every day, the minutes were well spent.

## The whole pipeline

```flow
Building and releasing are separated by one thing: the address of an image.
Change: Merge to main
Decide: Key from the source | !Image already exists?
Build: Pruned source | Cached layers | Image
Registry: Image named by its source
Release: !Environment rules | Host script | !Health check
Serve: New version | Previous version, kept
```

```yaml
name: Release API
on:
  push:
    branches: [main]
  schedule:
    - cron: '17 3 * * 1' # Weekly, for updates of the base image.
  workflow_dispatch:
    inputs:
      fresh:
        description: Build again, without the cache
        type: boolean
        default: false

permissions: {}

# One release at a time. A waiting run is replaced by a newer one, and the
# running one is never interrupted.
concurrency:
  group: release-api
  cancel-in-progress: false

env:
  IMAGE: ghcr.io/example-org/api
  FRESH: ${{ github.event_name == 'schedule' || inputs.fresh == true }}

jobs:
  image:
    # A manual run can be started from any branch.
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      packages: write
    outputs:
      digest: ${{ steps.existing.outputs.digest || steps.build.outputs.digest }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 24
      - uses: docker/setup-buildx-action@f87e5991a6d7451dcb8d9637bfbc97413f497069 # v4.4.1
      - uses: docker/login-action@8aa5831fb8d48d8f76594c7ddde61ae58019f550 # v4.8.0
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      # If the registry cannot answer, this builds again. That wastes a few
      # minutes and is never wrong.
      - id: existing
        run: |
          key=$(node scripts/image-key.mts apps/api)
          echo "key=$key" >> "$GITHUB_OUTPUT"
          if [[ "$FRESH" != true ]] &&
            found=$(docker buildx imagetools inspect "$IMAGE:$key" --format '{{json .Manifest}}'); then
            echo "digest=$(jq -r .digest <<< "$found")" >> "$GITHUB_OUTPUT"
          fi

      - if: ${{ !steps.existing.outputs.digest }}
        run: npx --yes turbo@2.11.17 prune api --docker

      - id: build
        if: ${{ !steps.existing.outputs.digest }}
        uses: docker/build-push-action@c3c9e263c25d99ce0380d002d59b67737d91b0dc # v7.4.0
        with:
          context: .
          push: true
          pull: true
          no-cache: ${{ env.FRESH == 'true' }}
          tags: ${{ env.IMAGE }}:${{ steps.existing.outputs.key }}
          cache-from: type=registry,ref=${{ env.IMAGE }}:cache
          cache-to: type=registry,ref=${{ env.IMAGE }}:cache,mode=max

  release:
    needs: image
    runs-on: [self-hosted, release]
    timeout-minutes: 10
    environment: production
    # No checkout: nothing from the repository runs on this machine.
    steps:
      - run: sudo /usr/local/bin/release api "$IMAGE@$DIGEST"
        env:
          DIGEST: ${{ needs.image.outputs.digest }}
```

The release job always runs, even when nothing was built. That is on purpose. It states which image should be live, and the script does nothing if that is already true. A release that failed yesterday is repaired by the next run, without anyone remembering it.

If the environment asks a person for approval, a run that waits for it is still a run, and later ones queue behind it. Reject the one you no longer want, or a fix will wait for a release that nobody intends to approve. Limit the environment to the main branch as well. The condition in the first job prevents accidents, and somebody who edits the workflow can remove it.

It passes a digest and not a tag. A tag is a name that can be moved. The digest is the image, so what was built is what is released, and what is written in the log can be found again.

The script on the host should accept only images whose origin it can check, start the new version beside the old one, wait for a real health check, and then move traffic. That is blue-green deployment, described with a script in [Leaving Kubernetes: When Dedicated Servers Make More Sense](/writing/leaving-kubernetes-for-dedicated-servers), and it works the same however the image was made. What the pipeline adds is the way back: the previous digest, kept on the machine, so that a rollback needs no build, no registry and no pipeline. Try it on a quiet day. A rollback that has never been used is a plan.

The same property that repairs a failed release will also undo a rollback. The main branch still contains the bad change, so the next run, even one for a corrected comment, releases it again. Follow a rollback with a revert on the main branch, or let the script on the host respect a hold that only a person can lift.

Database migrations are the exception to all of this, because an image can go back and a schema usually cannot. Each migration has to work with the version before it.

## Clean up, or stop building

A machine that builds every day fills its disk. The question is only whether you notice before or after the build that fails. Three things grow: images, build cache and volumes.

For images, "delete what is older than a week" is wrong in the week that matters. After a quiet month, everything is old, including the image you would roll back to. Keep a number of versions instead, and never touch one that a container uses.

```bash
#!/usr/bin/env bash
# Usage: prune-images.sh REPOSITORY [KEEP]    Set APPLY=1 to delete.
set -euo pipefail
repository="${1:?usage: prune-images.sh REPOSITORY [KEEP]}"
keep="${2:-5}"
[[ "$keep" =~ ^[1-9][0-9]*$ ]] || { echo 'KEEP must be 1 or more' >&2; exit 1; }

# Images of every container, stopped ones too: one of them may be the rollback.
in_use=$(docker ps --all --quiet | xargs -r docker inspect --format '{{.Image}}')

# Newest first, one line per image even if it has several tags.
docker image ls "$repository" --no-trunc --format '{{.CreatedAt}}|{{.ID}}' |
  sort -ru | cut -d'|' -f2 | awk '!seen[$0]++' | tail -n "+$((keep + 1))" |
  {
    failed=0
    while read -r id; do
      if grep -qF "$id" <<< "$in_use"; then
        echo "in use   $id"
      elif [[ "${APPLY:-}" == 1 ]]; then
        # By id and with --force, so that all names of the image go. Removing one
        # name of two frees nothing.
        if docker image rm --force "$id" > /dev/null; then
          echo "removed  $id"
        else
          failed=1
        fi
      else
        echo "would remove  $id"
      fi
    done
    exit "$failed" # Otherwise a failed deletion looks like success.
  }
```

The comment about names describes a quiet failure. An image that is tagged once for the registry and once for the local machine has two names. A script that removes the first reports success every day, and the disk fills anyway. Measure the free space before and after, and not the number of deletions.

The build cache needs a ceiling and not an age: `docker buildx prune --force --max-used-space 40gb` removes the least recently used records above it. If several pipelines share a builder, agree on one number. The smallest limit wins, and that pipeline empties everyone else's cache without knowing it.

Volumes hold data, so be careful with any command that prunes them. Test databases often leave an anonymous volume behind for each run. Start them with `docker run --rm`, or remove them with `docker rm --volumes`, and there is nothing to prune later.

On the hosted side, set `retention-days` on artifacts. The default is 90 days, and a test report is rarely opened after three. Give the registry a policy too, with an exception for whatever is running.

Finally, let the build check the disk before it starts, and refuse below a reserve. A clear refusal takes a minute to understand. A build that dies halfway because the disk is full takes an hour.

## When managed is the better choice

Leave the pipeline with a provider if any of these is true:

- the repository is public, or accepts work from people you do not know
- the invoice is smaller than one hour of an engineer's time each month
- nobody wants to own a build machine, or only one person could
- an auditor expects clean, isolated builds, and you would have to prove yours are
- load is uneven, with twenty parallel jobs before a release and none after it

Own the machine for its warm cache and its fixed price, and only if somebody's name is beside it. When it breaks, nobody can release, and that includes the fix for whatever else is broken. Keep the hosted path working, and use it once a month.

## The order I would take

1. Measure a week: runs, minutes, repeated results, merge to production.
2. Stop building the same content twice.
3. Shrink what each build reads, and separate dependencies from source.
4. Set limits on artifacts, images and caches.
5. Separate the build from the release, and pass a digest between them.
6. Only then decide where the build should run.

The last step is the one with the visible invoice, so it attracts the attention. After the first five, it is a smaller question.

## What was tested

The key script ran on a small npm monorepo with Turborepo. The key stayed the same after changes to documentation and to another app. It changed with an indirect dependency and with the Dockerfile, returned to its old value after a revert, and refused to be made when a shared file was missing. The commands in the Dockerfile were run one by one on the pruned copy, and the result started without the other app's packages.

The workflow was checked with `actionlint`, and has not run on GitHub. The cleanup script ran against a stand-in for the `docker` command, with images that have two names, a rollback image in use, a dry run and a deletion that fails. The Vercel commands were not run. Try the last three in a place where a mistake is cheap.

## References

- [GitHub Actions: secure use](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub Actions: workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [GitHub Actions: concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
- [GitHub Actions: billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [Docker: registry cache](https://docs.docker.com/build/cache/backends/registry/)
- [Docker: build secrets](https://docs.docker.com/build/building/secrets/)
- [Docker: buildx prune](https://docs.docker.com/reference/cli/docker/buildx/prune/)
- [Turborepo: prune](https://turborepo.dev/docs/reference/prune)
- [Vercel: deploying prebuilt output](https://vercel.com/docs/cli/deploy)
