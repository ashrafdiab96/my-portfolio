---
title: Optimizing Video Rendering Infrastructure at Scale
summary: Finding what really limits a render worker, sharing downloads, protecting the disk, and adding interruptible machines for peaks without paying for them all day.
category: Engineering Practice
tags: Infrastructure, Cost optimization, Reliability, Architecture, TypeScript
editorial: 2026-10-04
published: 2026-12-27
status: published
---

Rendering is the part of a video product that cannot be made clever. Somebody has to calculate every frame. One minute of video at 30 frames per second is 1,800 pictures, and each has to be read, drawn, combined and compressed. An index can make a slow query a hundred times faster. Nothing does that for a render. What you can do is stop wasting the machines around it.

At Minvo, the render capacity is built and run by colleagues: dedicated machines for the normal load, and interruptible cloud machines that join when the queue grows. I work on the product that fills that queue. This article collects the engineering behind such a setup. The code, the simulation and the measurements were made for this article. They contain no figures from Minvo, and each comes with what it can and cannot tell you.

## Four words that are not the same

Most arguments about render performance are arguments about words. These four move independently, and each has its own fix.

| Word | Question | Improves with |
| --- | --- | --- |
| Latency | How long does one job take once it has started? | More threads or tabs for that job, faster settings |
| Throughput | How many jobs finish per hour? | Filling the machine, usually with several jobs at once |
| Capacity | How many machines are available right now? | Renting more of them |
| Cost | What does one finished minute cost? | Higher use of what you already pay for |

A change can improve one and harm another. Running four jobs on a machine instead of one makes each job slower and the machine more productive. Adding machines shortens the queue and makes no render faster. Cheaper machines lower the price of an hour and may raise the price of a finished video, if a third of the work is done twice.

What the customer feels is a fifth number: the time from the click to the finished video. It is the wait plus the render. When a queue exists, the wait is usually the larger part, and no work on the render itself will change that.

## Two kinds of work

Video workers do two things that look alike from outside and are limited by different resources.

**Encoding and cutting with FFmpeg** is mostly processor work. Decoding, scaling and compressing use several threads, and memory stays modest unless the resolution is high or many inputs are open.

**Rendering a composition with Remotion** means running a browser. Captions, animations and layouts are a web page. Remotion opens it in several tabs, takes a picture of each frame, and hands the pictures to FFmpeg. That uses the processor and also a lot of memory, since every tab holds the page, its images and its decoded video frames.

| Resource | What uses it | What happens at the limit |
| --- | --- | --- |
| Processor | Encoding, drawing frames | Everything gets slower, evenly |
| Memory | Browser tabs, frame caches, 4K frames | A process is killed, and the job is lost |
| Disk space | Sources, intermediate files, outputs | Every job on the machine fails together |
| Disk speed | Large sources read by many jobs | The processor waits and looks idle |
| Network | Downloading sources, uploading results | Jobs take longer before any work starts |

The last column is the useful one. A lack of processor time is a delay. A lack of memory or disk is a failure, and often a failure of jobs that did nothing wrong. So decide the number of jobs by memory and disk first. Then see how much processor time is left to use.

Find out which one it really is before you buy anything. Record for each job how long it spent on downloading, rendering, encoding and uploading. These four numbers explain more than any graph of the machine.

## How many jobs on one machine

There are two settings, and they compete for the same processor: how many jobs run side by side, and how much one job may use. For FFmpeg the second is the number of threads. For Remotion it is [concurrency](https://www.remotion.dev/docs/terminology/concurrency), the number of tabs.

Here is a small measurement with FFmpeg: the same two-second clip in 1080p, encoded with `libx264`, on a laptop with 14 threads. It is the median of three rounds.

| Jobs at once | Threads each | One job takes | Clips per minute |
| --- | --- | --- | --- |
| 1 | 14 | 3.1 s | 20 |
| 1 | 7 | 4.3 s | 14 |
| 2 | 7 | 5.4 s | 22 |
| 4 | 4 | 9.4 s | 25 |

One job with all the threads is the fastest way to get one clip. Four jobs with four threads each finish about a quarter more clips per minute, and each clip takes three times as long. Both are right. The first is what you want for a person who is waiting in front of a preview, and the second for a night of batch work.

Do not take the numbers with you. It is a laptop on battery with a generated test picture, and repeated rounds differed by a fifth or more. Take the method. On your own machine, with your own videos, raise one setting at a time until throughput stops growing, then go one step back.

For Remotion, [`npx remotion benchmark`](https://www.remotion.dev/docs/cli/benchmark) compares several values for one composition. Its documentation warns that too many tabs bring little and may crash the render. Three habits help:

- **Derive the setting from the machine.** A fixed number that suits a large server is wrong on a smaller one. Remotion refuses a concurrency above the number of processor threads, so a value copied from the big machine does not run slowly on the small one. It does not run.
- **Count all jobs together.** Four renders with eight tabs each are 32 tabs.
- **Look at the caches.** By default, Remotion's cache for video frames may use [half of the memory](https://www.remotion.dev/docs/renderer/render-media) that is available when the render starts. That is sensible for one render on a machine, and far too much when four of them make the same assumption. Set it.

Different work deserves different numbers. A composition with captions over one video and a composition with six moving layers are not the same job. 4K has four times the pixels of 1080p. If you can, let each job say how much memory it needs, and let the worker add up. I describe that in [Replacing Managed Background Jobs with a Self-Hosted Task Runner](/writing/self-hosted-task-runner-for-background-jobs), together with claims, leases and retries, so I will not repeat them here.

## Quality is a setting too

It is tempting to win time with a faster encoder preset. Measure what it does to the picture and to the file.

| Preset, all at CRF 21 | Time | File size | VMAF |
| --- | --- | --- | --- |
| `veryfast` | 1.3 s | 7.3 MB | 95.1 |
| `fast` | 2.4 s | 11.2 MB | 96.3 |
| `medium` | 3.5 s | 10.9 MB | 96.5 |
| `slow` | 6.3 s | 10.1 MB | 96.3 |

VMAF estimates how close the result looks to the original, up to 100. This is the same laptop and the same artificial clip, so the values say nothing about your videos. What they do show is that the same CRF does not mean the same quality in every preset. A comparison that looks only at time would choose the first row and never mention that the picture changed.

Decide the quality first, with people looking at real videos. Then find the cheapest settings that reach it, and count the file size too, because a file is encoded once and downloaded many times.

And encode only once. Every intermediate file that is compressed again costs time and loses a little quality.

## The shape of the workers

```flow
Steady machines take work first. Overflow machines see only what is left waiting.
Queue: Render jobs, each with memory need and age
Policy: !Estimated waiting work | !Age of the oldest job
Steady: Dedicated workers, always on
Overflow: Interruptible workers, started for peaks
On each machine: !Memory budget | !Shared source files | !Disk reserve
Result: Upload under the job's own name | Local files removed
```

**Dedicated machines** are cheap for each hour of work, provided that they work. You pay for the night as well. Size them for the floor and a bit more, not for the peak.

**Overflow machines** cost more per hour, or can disappear, and cost nothing when they do not exist. They take minutes to help: start, load the image, fetch the first source.

The rule for sharing is simple. Dedicated workers take any job at once. Overflow workers take only jobs that have already waited for a short time. Nobody has to assign anything, and the machines that are paid for anyway are always filled first.

Some jobs should never go to overflow machines, for example a 4K render that needs more memory than they have. Then leave these jobs out of the signal that starts such machines as well. Otherwise, one large job starts a machine that cannot take it, waits, and starts another.

## When to add a machine

The usual signal is the length of the queue. For rendering it is a poor one, because ten short clips and ten long videos look the same. Two better signals complete each other:

- **Estimated work that is waiting**, in seconds. It says how many machines are needed. An estimate from the length of the output and the kind of job is good enough.
- **The age of the oldest job.** It says that something is wrong with the estimate, or that a job is stuck behind others. It cannot say how many machines to add, so it adds one.

```ts
type Machine = { id: string; state: 'starting' | 'busy' | 'idle'; idleSeconds: number }

export type View = {
  /** Estimated render time of all waiting jobs that an overflow machine may take. */
  queuedSeconds: number
  oldestWaitSeconds: number
  baseWorkers: number
  overflow: Machine[]
}

export type Policy = {
  /** Clear the queue within this time. Longer than a machine needs to start. */
  targetSeconds: number
  /** Add a machine if any job waits longer, whatever the estimate says. */
  maxWaitSeconds: number
  /** Keep an idle machine this long, in case the next jobs are close behind. */
  keepIdleSeconds: number
  maxOverflow: number
}

export function planOverflow(view: View, policy: Policy): { start: number; stop: string[] } {
  const current = view.overflow.length
  const starting = view.overflow.some(({ state }) => state === 'starting')

  let wanted = Math.ceil(view.queuedSeconds / policy.targetSeconds) - view.baseWorkers
  // Estimates can be wrong, and one long job hides in a short queue. One step at a
  // time: the machine that is starting may already be the answer.
  const overdue = view.queuedSeconds > 0 && view.oldestWaitSeconds > policy.maxWaitSeconds
  if (overdue && !starting) wanted = Math.max(wanted, current + 1)
  wanted = Math.min(Math.max(wanted, 0), policy.maxOverflow)

  if (wanted > current) return { start: wanted - current, stop: [] }

  // Never a busy machine, and nothing at all while jobs are waiting.
  if (view.queuedSeconds > 0) return { start: 0, stop: [] }
  const stop = view.overflow
    .filter(({ state, idleSeconds }) => state === 'idle' && idleSeconds >= policy.keepIdleSeconds)
    .map(({ id }) => id)
  return { start: 0, stop }
}
```

The function only calculates, so it can be tested with invented situations. Around it you need a loop that runs every minute, reads the state, and calls the cloud provider.

Some choices in it are worth defending:

- **`targetSeconds` has to be longer than the start of a machine.** If a machine needs two minutes and the target is one, the policy always orders too many.
- **Machines that are starting count as machines.** Without this, every pass orders the same ones again until the first arrives.
- **A busy machine is never stopped.** Stopping it to save a few minutes throws away the work it has done.
- **There is a fixed maximum.** A bug, or a customer with a script, must not decide your invoice. Reaching the maximum should raise an alert, since from then on the queue grows.

If the loop crashes, nobody stops the machines. Give each overflow machine its own rule to shut down after a long time without work.

### What such a policy buys

To compare policies, here is a simulation: 200 random working days with about 330 jobs each, 25 jobs an hour normally and 150 in one busy hour, two minutes to start a machine. The jobs are invented, and each machine runs one at a time. The time is from request to finished video.

| Setup | Typical | Slowest 5% take over | Machine hours |
| --- | --- | --- | --- |
| 2 machines | 10 min | 56 min | 16 |
| 5 machines, always on | 1.5 min | 3.6 min | 40 |
| 2 machines and up to 3 more | 2.2 min | 6 min | 16 + 2.9 |

The third row is close to the second in experience, and close to the first in hours. That is the whole argument for overflow. The result depends on the shape of the day, though. With a load that is high all day, the extra machines never stop, and then a third dedicated machine is the better answer.

No render became faster here. The time was saved in the queue. And hours are not money: a dedicated hour and a cloud hour have different prices.

Keeping an idle machine for ten minutes looks wasteful. In the simulation it shortened the waits a little and cost about a third more overflow hours. How long is right depends on what starting a machine costs you.

## Machines that can vanish

Cloud providers sell unused capacity at a large discount, under the condition that they may take it back. Google advertises [up to 91%](https://docs.cloud.google.com/compute/docs/instances/spot) for its Spot VMs. "Up to" is the important part, and so are the other terms: the machine may be stopped at any time, there may be none when you ask, and no service level agreement applies.

Rendering suits this better than most work. A job has a clear start and end, its input is stored elsewhere, and doing it twice does no harm except cost. For that, three things have to be true.

**The job comes back quickly.** A machine that vanishes cannot tell anybody. Another worker must notice that its lease is no longer renewed. With a lease of one minute, a job loses about a minute, and with a lease of fifteen it loses more than most renders take.

**Doing it twice is safe.** Write the result under a name that comes from the job, and mark the job as finished only after the upload is complete. The second run then replaces the file, and no customer sees half a video.

**Interruptions do not use up attempts for ever, and are not free for ever either.** A job that is handed back in an orderly way should keep its attempt. A job whose machine disappears spends one, because from outside this looks the same as a job that kills its machine. After two interruptions, a dedicated machine should take it.

If there is a warning, use it. Google's shutdown period is best effort and at most 30 seconds, and a longer notice of 120 seconds [can be requested](https://docs.cloud.google.com/compute/docs/instances/create-use-spot). That is enough to stop taking jobs and hand back the current one. Treat this as an improvement and not as the mechanism. The recovery has to work without it.

The same simulation with about one interruption for each hour that a machine runs, which is a harsh assumption, moved the slowest 5% from 6 minutes to 6.7. About two jobs a day were rendered twice. The policy replaced the lost machines by itself, since the queue grew again. Interruptions hurt little here because the dedicated machines never stop. If all capacity were interruptible, it could all go at once, and at exactly the time when everybody else wants machines too.

Rendering in pieces and keeping the finished ones is worth it for videos that take an hour. For renders of a few minutes, the joints and the additional ways to fail cost more than they save.

## Download once

One long video often becomes many clips. Twenty jobs, the same source, perhaps several gigabytes. If each job downloads its own copy, the machine spends its time, network and disk on nineteen files that it already has.

Jobs that overlap can share one download:

```ts
/** Runs `work` with a local copy. Jobs that overlap share one download. */
async use<T>(url: string, work: (file: string) => Promise<T>): Promise<T> {
  let entry = this.entries.get(url)
  if (!entry) {
    entry = { file: this.download(url), users: 0 }
    this.entries.set(url, entry)
  }
  entry.users++
  try {
    return await work(await entry.file)
  } finally {
    if (--entry.users === 0) {
      this.entries.delete(url)
      const file = await entry.file.catch(() => undefined)
      if (file) await rm(join(file, '..'), { recursive: true, force: true })
    }
  }
}
```

The map holds the promise of the file, not the file, and it is filled before anything is awaited. This is what makes it work. The second job finds the entry while the first is still downloading, and waits for the same promise. In the test, 35 overlapping jobs caused one request.

The number of users decides when the file is deleted. When the last job is done, it goes, also if that job failed. A failed download is not remembered, so the next job may try again.

A real cache would keep files for a while in case more jobs follow. That is also how disks fill up. Begin with sharing, and add a limited cache only if sources often come back later.

Three more limits belong here. Allow only a few downloads at the same time, or they all become slow together. Give each a time limit. And use the address of the object as the key, not a signed link that is different for every job, because then nothing is ever shared.

## Keep the disk from filling

A full disk is the worst of the ordinary failures. It does not stop one job, it stops all of them, and also the logs that would have explained it.

Checking the free space before a download is not enough. Two jobs check at the same moment, both see enough space, and both start. So the space has to be promised:

```ts
// Promise the space before waiting for anything, or two checks could both pass.
this.promised += expected
let folder: string | undefined
try {
  const { bavail, bsize } = await statfs(directory)
  if (bavail * bsize - this.promised < reserveBytes) {
    await response.body.cancel()
    throw new NoDiskSpace('Not enough free space for this source')
  }
```

`promised` is the number of bytes that running downloads have yet to write. It goes down as they arrive on the disk, since from then on the file system counts them. `reserveBytes` is never used, because outputs and temporary files need room too. And the transfer itself stops when a file turns out larger than the server announced.

`NoDiskSpace` is an error of its own, since it means "not here" and not "not possible". The job should go back to the queue without losing an attempt, and with a short delay, so that the same machine does not take it again at once. A machine that is below its reserve should stop taking jobs altogether until it has cleaned up.

The rest is housekeeping, and it decides whether the machine still works in three months:

- One directory for each job, removed at the end whatever the result.
- A sweep at the start of the worker for directories left by a crash.
- An alert on free space that leaves enough time to act, instead of one at 99%.
- Old container images and logs on the list as well.

## Retries that make sense for rendering

A failed render is expensive to repeat, so the reason matters more than usual.

| Failure | Sensible reaction |
| --- | --- |
| Machine gone, lease expired | Again, elsewhere |
| No disk space here | Again, elsewhere, attempt returned |
| Killed for memory | Once more on a larger machine, or with fewer tabs |
| Source cannot be downloaded | Again with growing delay |
| Source is broken, or not a video | No retry, tell the customer |
| Composition throws an error | No retry, tell the team |

The third row is the common trap. The same job with the same settings will need the same memory. Three attempts then mean three times the cost and the same result.

Check cheap things first. Reading the properties of a source with `ffprobe` takes a moment. Finding out during the render takes a render.

## Measuring a change

Before you believe an improvement, including the ones in this article:

1. **Take real jobs,** ten or twenty, of different kinds: short, long, 4K, many layers. Keep them as a fixed set.
2. **Run them on the machine that will do the work,** with nothing else on it, and more than once. Report the median and the spread.
3. **Change one thing.**
4. **Write down all of it:** time per job, jobs per hour, peak memory, peak disk, size of the result, quality.
5. **Test the full machine too.** A setting that is best for one render can be the worst for four.

Then translate it into the cost of one finished minute of video: what the machines cost in a month, divided by the minutes they delivered. This number contains everything, including idle nights, repeated work and failed jobs. [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs) uses the same idea for the whole product. A faster setting that does not lower it, and does not shorten the wait either, has not changed anything that matters.

## When not to build this

If you render a few hundred videos a day at irregular times, a rendering service or cloud functions are likely to be cheaper than one idle machine and the person who looks after it. The setup described here makes sense when there is a steady load that keeps machines busy, and peaks on top of it.

I would take these steps in this order: measure each phase of a job, share the downloads, protect the disk, choose the concurrency per machine, make interrupted jobs harmless, and only then scale automatically. The first five make every machine you already have worth more. The last one multiplies whatever you have, including the waste.

## What was tested

The scaling policy and the download code were type-checked in strict mode and run on Node.js 24 on Linux. The tests cover the scaling decisions, 35 jobs that share one source, a failing job beside a working one, downloads that break off, time out or are missing, files larger than announced, and a second download that is refused while the first needs the space.

The measurements used FFmpeg 9.0 on one laptop with a synthetic clip. The simulation uses invented jobs, perfect estimates and one job per machine, so it favours the policy. Not covered are real interruptions, a real cloud provider, and Remotion under load. Those need your compositions and your machines.

## References

- [Remotion: concurrency](https://www.remotion.dev/docs/terminology/concurrency), [benchmark](https://www.remotion.dev/docs/cli/benchmark) and [performance tips](https://www.remotion.dev/docs/performance)
- [Remotion: renderMedia, including the frame cache](https://www.remotion.dev/docs/renderer/render-media)
- [FFmpeg: H.264 encoding guide](https://trac.ffmpeg.org/wiki/Encode/H.264)
- [Netflix: VMAF](https://github.com/Netflix/vmaf)
- [Google Cloud: Spot VMs](https://docs.cloud.google.com/compute/docs/instances/spot)
- [Google Cloud: creating and using Spot VMs](https://docs.cloud.google.com/compute/docs/instances/create-use-spot)
- [Node.js: statfs](https://nodejs.org/api/fs.html#fspromisesstatfspath-options)
