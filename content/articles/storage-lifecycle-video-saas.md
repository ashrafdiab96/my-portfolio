---
title: Storage Lifecycle Management for Video SaaS Platforms
summary: A retention design for video, with a cleanup that can be stopped, repeated and checked, and proof that nothing still needs a file before it goes.
category: Architecture
tags: Storage, Video, PostgreSQL, Reliability, Cost optimization
editorial: 2026-12-13
published: 2026-12-27
status: published
---

Most costs in a SaaS product fall when usage falls. Storage does not. A customer who uploaded forty hours of video in March and cancelled in April is still on the invoice in December, and nothing in the product will ever say so. No page is slow, no alert fires, and the line on the bill only moves in one direction.

The fix sounds like a small script: find old files and delete them. I think it is one of the more dangerous jobs a video product can run. It works at night, on customers' property, without anyone watching, and it has no undo.

At Minvo, colleagues built and run the media cleanup. I work on the parts around it, among them publishing clips to social networks, which is one of the reasons a file may have to stay. This article is my own design for such a system. The code uses an invented schema, and it does not describe Minvo's rules or its storage.

## Why video products collect files

One upload becomes many objects. The sizes here are invented, for one hour of video:

| Object | Size | Can it be made again? | Who misses it |
| --- | --- | --- | --- |
| Source, as uploaded | 4,000 MB | No | Anyone who wants to edit again |
| Smaller copy for the editor | 600 MB | Yes, from the source | The editor, for a minute |
| Twenty finished clips, with thumbnails | 800 MB | Only while the source exists | The customer |
| Audio and waveform | 90 MB | Yes, from the source | Nobody |
| Working files of failed jobs | 0 to 8,000 MB | Not needed | Nobody, ever |

Three things follow. The source is the largest object and the least opened. The clips are what the customer came for. And the last row, which no customer has ever seen, can be the biggest of all, because failed jobs leave things behind and nobody lists them.

The third column is the one people skip. "Can be made again" is a chain. A clip can be rendered again only while its source exists, so deleting the source quietly changes the clip from a copy into an original.

## Give each kind its own rule

A single rule, such as "delete everything 90 days after upload", is simple and wrong in both directions. It keeps useless working files for three months, and it takes away finished work that people link to.

```flow
One upload, three lifetimes. Each kind of file ends for its own reason.
Upload: Source video
Process: Working files | Editor copy
Produce: Finished clips
Keep while: Job is running | Editing is offered | !Customer or schedule needs it
End: Hours | When the project expires | Much later, with notice
```

| Kind | Expires | Reason |
| --- | --- | --- |
| Temporary | Hours after the job ends | It has no reader |
| Source, with its editor copy | When editing is no longer offered | Large, and seldom opened |
| Derived | Later than its source, and told to the customer | It is the product |

Separating the first two from the third is the decision that matters most. The source can go early, and the clips can stay for a long time at a fraction of the size. It has a price, and the product has to show it: after the source is gone, the clip can be watched and downloaded, and it cannot be edited or rendered again. If the interface still offers an Edit button, the retention rule has a bug, even if the cleanup is perfect.

These are product decisions and not engineering defaults. Somebody has to answer them in writing:

- What did we promise on the pricing page and in the terms?
- What happens on cancellation, and how long is there to come back?
- Are clips embedded on other sites, or linked from old posts?
- Who is told, how early, and can they export everything first?
- Does a person's request to be forgotten override all of this? It should, and it needs its own path.

If your product is sold under other companies' names, their customers need the same notice, and will not know to ask you for it.

## One row for each stored object

Paths to files tend to spread. The project row has a video address, the clip row has another, and a thumbnail column sometimes contains the same file as the one beside it. A cleanup that walks through such columns meets the same object twice, and must know every table that will ever hold a path.

Keep a register instead. Each stored object has one row, and everything else refers to the row.

```sql
create table media (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('source', 'derived', 'temporary')),
  object_key text not null unique,
  bytes bigint, -- Known when the upload is complete.
  state text not null default 'uploading'
    check (state in ('uploading', 'live', 'condemned', 'deleting', 'deleted')),
  expires_at timestamptz, -- null: no end date
  condemned_at timestamptz,
  claimed_at timestamptz,
  attempts int not null default 0,
  deleted_at timestamptz,
  check (state <> 'live' or bytes is not null)
);

-- Reasons to keep an object, whatever its age.
create table media_uses (
  media_id bigint not null references media,
  used_by text not null,
  primary key (media_id, used_by)
);
```

`unique` on the key makes "the same file twice" impossible instead of unlikely. A key is never used again for another file, so a late deletion can never hit something new. The row stays after the file is gone, because "this was deleted on 3 May" is an answer, and a missing row is not.

Write the row before the upload starts, with a short expiry. When the upload is complete, set its size, its real expiry and the state `live`, on the condition that it is still `uploading`. Then an upload that dies halfway is already on the list, and one that is still running is not mistaken for a file that was lost.

The state is what makes deletion safe. An expired object is not deleted. It is condemned, and it waits.

| State | The file | Can it be saved? |
| --- | --- | --- |
| `uploading` | Not complete | |
| `live` | Served | |
| `condemned` | Still there, end announced | Yes, by a new use or a later expiry |
| `deleting` | May be gone at any moment | No |
| `deleted` | Gone, row kept | No |

## The race that loses a customer's file

The cleanup checks that no scheduled post needs a clip. A second later, a customer schedules one. The cleanup deletes the file. Both did the right thing with what they knew, and on Friday the post fails.

Checking again just before the deletion makes the gap smaller. Closing it needs one rule for both sides: **lock the media row first, then look.**

```ts
import type { Pool, PoolClient } from 'pg'

async function transaction<T>(pool: Pool, work: (tx: PoolClient) => Promise<T>): Promise<T> {
  const tx = await pool.connect()
  try {
    await tx.query('begin')
    const result = await work(tx)
    await tx.query('commit')
    return result
  } catch (error) {
    await tx.query('rollback')
    throw error
  } finally {
    tx.release()
  }
}

/** Anything that needs the file later calls this first, a scheduled post for example. */
export function addUse(pool: Pool, mediaId: number, usedBy: string) {
  return transaction(pool, async (tx) => {
    const { rows } = await tx.query('select state from media where id = $1 for update', [mediaId])
    const state = rows[0]?.state
    if (state !== 'live' && state !== 'condemned') {
      throw new Error('This file is no longer available')
    }
    await tx.query('insert into media_uses values ($1, $2) on conflict do nothing', [
      mediaId,
      usedBy,
    ])
    // A new use saves a file that was waiting to be deleted.
    await tx.query(`update media set state = 'live', condemned_at = null where id = $1`, [mediaId])
  })
}
```

If the customer is first, the cleanup waits, and then finds the use. If the cleanup is first, the customer's request brings the file back, or is told at once that it is too late. Telling them now is the point. An error while scheduling is a small annoyance, and a missing video on Friday is not.

A use also has to end. When the post is published or cancelled, delete its row in `media_uses` in the same transaction. A use that nobody removes keeps its file for ever, and the bill starts to grow again for a new reason. Look now and then for uses whose owner no longer exists.

The other side of the race is easy to write almost correctly:

```ts
const EXPIRED = `m.kind = $1 and m.state in ('uploading', 'live') and m.expires_at < now()
  and not exists (select 1 from media_uses u where u.media_id = m.id)`

type Kind = 'source' | 'derived' | 'temporary'
type Options = { apply?: boolean; batch?: number; maxShare?: number }

/** Marks expired objects of one kind. Nothing is deleted here. Without `apply` it only reports. */
export async function condemnExpired(
  pool: Pool,
  kind: Kind,
  { apply = false, batch = 500, maxShare = 0.1 }: Options = {},
) {
  const { rows } = await pool.query(
    `select count(*) filter (where ${EXPIRED})::int as expired,
            coalesce(sum(m.bytes) filter (where ${EXPIRED}), 0)::float8 as bytes,
            count(*)::int as total
     from media m where m.kind = $1 and m.state in ('uploading', 'live')`,
    [kind],
  )
  const plan = rows[0]
  if (!apply) return { ...plan, condemned: 0 }

  // A wrong rule usually matches far too much. Stop before it does anything.
  if (plan.expired > plan.total * maxShare) {
    throw new Error(`${plan.expired} of ${plan.total} objects would go. Check the rule first.`)
  }

  const { rows: candidates } = await pool.query(
    `select m.id from media m where ${EXPIRED} order by m.expires_at limit $2`,
    [kind, batch],
  )
  let condemned = 0
  for (const { id } of candidates) {
    await transaction(pool, async (tx) => {
      await tx.query('select 1 from media where id = $1 for update', [id])
      // A second statement on purpose: it sees a use saved while we waited for the lock.
      const { rowCount } = await tx.query(
        `update media m set state = 'condemned', condemned_at = now()
         where m.id = $2 and ${EXPIRED}`,
        [kind, id],
      )
      condemned += rowCount ?? 0
    })
  }
  return { ...plan, condemned }
}
```

It is tempting to drop the lock and keep the `update`, since its condition already excludes objects in use. In PostgreSQL's default isolation level, a statement works with [the data as it was when the statement began](https://www.postgresql.org/docs/current/transaction-iso.html). If the update has to wait for the customer's transaction, it then continues with the old view of `media_uses`, sees no use, and condemns the file. I tested both versions, and the short one fails exactly that way.

A renewal is the other way to save a file. Changing only `expires_at` is not enough, because a condemned file would still be deleted on schedule. Changing only the state is not enough either, because the next run would condemn it again. Both have to change together:

```ts
/** Gives an object a later end, after a renewal for example. Also saves a condemned one. */
export async function extend(pool: Pool, mediaId: number, until: Date) {
  const { rowCount } = await pool.query(
    `update media set state = 'live', condemned_at = null, expires_at = $2
     where id = $1 and state in ('live', 'condemned')`,
    [mediaId, until],
  )
  if (!rowCount) throw new Error('This file is no longer available')
}
```

This one needs no separate lock. Its condition looks only at the row it changes, and PostgreSQL checks that row again after waiting for it.

## Three protections before anything is deleted

`condemnExpired` contains the safeguards I would not ship without.

**The default does nothing.** Without `apply`, it returns what would happen. Run it like that for a week and read the numbers with somebody from the product side. "This removes every clip older than two years" is a sentence that starts a useful conversation before the deletion, and a very different one after it.

**It refuses to do too much.** A missing condition or a date in the wrong unit does not match a few extra rows. It matches most of the table. Compare the plan with the size of the library and stop above a share. Compare within one kind, as the code does. An upload has one source and many small files, so a rule that wrongly takes every source is a tiny share of all objects and most of the bytes. Temporary files need a higher limit, since most of them are supposed to go. The first run on an old library will be over any limit, so a person has to raise it on purpose, for that run.

**Condemned is not deleted.** The waiting time is when mistakes surface: a customer writes, a counter looks wrong, somebody remembers a feature. During that time, recovery is one call to `extend`.

A soft-delete setting in the storage service is a good second net. Google Cloud Storage has one that [keeps deleted objects for seven days by default](https://docs.cloud.google.com/storage/docs/soft-delete). S3 offers versioning. Neither replaces the waiting state, since they know nothing about your customers. Both also cost money: objects in soft delete, and old versions, are still billed. If you delete a terabyte and the invoice does not move, look there first.

## Delete in small, repeatable steps

A file store and a database share no transaction, so a crash between them is always possible. The order decides which mistake you get. If the row is closed first, a crash leaves a file that nobody will ever look for. If the file is deleted first, a crash leaves a row that will be tried again. The second is the one you want, provided that trying again is harmless.

```ts
export type Store = { remove(key: string): Promise<'removed' | 'missing'> }

// Waited long enough, or taken by a run that never finished.
const DUE = `m.kind = $1 and (
  (m.state = 'condemned' and m.condemned_at < now() - make_interval(days => $2))
  or (m.state = 'deleting' and m.claimed_at < now() - interval '1 hour'))`

/** Deletes condemned objects of one kind. Without `apply` it only counts them. */
export async function reclaim(
  pool: Pool,
  store: Store,
  kind: Kind,
  { apply = false, batch = 500, graceDays = 7 } = {},
) {
  const result = { removed: 0, missing: 0, failed: 0, bytes: 0 }
  if (!apply) {
    const { rows } = await pool.query(
      `select count(*)::int as due, coalesce(sum(m.bytes), 0)::float8 as bytes
       from media m where ${DUE}`,
      [kind, graceDays],
    )
    return { ...result, ...rows[0] }
  }

  const { rows: claimed } = await pool.query(
    `with due as materialized (
       select m.id from media m where ${DUE}
       order by m.claimed_at nulls first, m.condemned_at
       limit $3 for update skip locked
     )
     update media set state = 'deleting', claimed_at = now(), attempts = attempts + 1
     from due where media.id = due.id
     returning media.id, media.object_key,
       coalesce(media.bytes, 0)::float8 as bytes`,
    [kind, graceDays, batch],
  )
  for (const media of claimed) {
    try {
      const outcome = await store.remove(media.object_key)
      const { rowCount } = await pool.query(
        `update media set state = 'deleted', deleted_at = now()
         where id = $1 and state = 'deleting'`,
        [media.id],
      )
      if (!rowCount) continue // Another run finished this one.
      result[outcome]++
      if (outcome === 'removed') result.bytes += media.bytes
    } catch (error) {
      result.failed++ // Stays in 'deleting', and is due again in an hour.
      console.error({ mediaId: media.id, error })
    }
  }
  return { ...result, due: claimed.length }
}
```

Taking work with `skip locked` and taking it over after a crash are the same ideas as in [Replacing Managed Background Jobs with a Self-Hosted Task Runner](/writing/self-hosted-task-runner-for-background-jobs). A few choices here are particular to files:

- **A missing file is a success.** The goal was that the file is gone. A cleanup that treats "not found" as an error keeps the row, meets it again the next night, and does so for ever. Once enough such rows exist, they fill the whole batch, and nothing real is deleted any more. Stores differ here. Google Cloud Storage reports a missing object, while S3 [answers a plain delete the same way](https://docs.aws.amazon.com/AmazonS3/latest/API/API_DeleteObject.html) whether the key existed or not, so on S3 `missing` needs a look first, or stays at zero.
- **Every other error keeps the row.** A permission problem or an outage must never be recorded as "gone".
- **New work comes before failed work.** Rows that were tried already go to the back of the line, so a few broken ones cannot block the rest. Report rows with five attempts or more, because they need a person.
- **Two runs can overlap.** `skip locked` gives them different rows. If one is so slow that another takes over its row, the file is deleted twice, which does no harm because keys are never used again.

Start with a small batch, and with temporary files only. They have no owner and no opinion, and they need no waiting time, so `graceDays` can be 0 for them.

## What the bucket can do by itself

Object stores have lifecycle rules, which delete by age, prefix or tag without any code of yours. Use them where age really is the whole rule:

- working files under their own prefix, after a day or two
- [incomplete multipart uploads](https://docs.aws.amazon.com/AmazonS3/latest/userguide/abort-mpu.html), whose parts are billed and which do not appear in a normal listing
- old versions, if versioning is on

Do not use them for anything a customer can see. A bucket rule cannot ask whether a post is scheduled for Friday, and it does not tell your database. Leave a margin as well: these rules run in the background, and Google notes that a change to one [can take up to 24 hours](https://docs.cloud.google.com/storage/docs/lifecycle) to take effect.

Moving old sources to a colder class looks like a compromise that hurts nobody. Do the sum first. Colder classes charge for reading, for moving each object, and [for a minimum time](https://aws.amazon.com/s3/pricing/), which is 30 days for S3 Standard-IA and 180 for Glacier Deep Archive. Delete a file after 45 days in a class with a minimum of 180, and you pay for all 180. For one large file that may still be the cheaper choice, and for thousands of small ones it may not. The customer is often the stronger argument. If somebody opens the editor, they are not going to wait for a restore that takes hours.

### Copies you forgot

A CDN may keep serving a file after the original is deleted, until its copy expires or [you invalidate it](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html). For routine expiry that is usually fine. For a request to erase personal data it is not, and the same goes for backups, analytics exports and the working disks of the machines that render. Make a list of every place a video can be, before somebody asks you for it.

## Compare both sides

The register says what should exist. The bucket knows what does. They drift apart through crashes, scripts run by hand, and code that was written before the register.

```ts
type Listed = { key: string; bytes: number; modified: Date }

const DAY_MS = 24 * 60 * 60_000

/** Reports only. `states` must be read before the listing starts. */
export function compare(listed: Iterable<Listed>, states: Map<string, string>, now: Date) {
  const missing = new Set([...states].filter(([, state]) => state === 'live').map(([key]) => key))
  const unknown: Listed[] = []
  const undead: Listed[] = []

  for (const object of listed) {
    missing.delete(object.key)
    const state = states.get(object.key)
    if (state === 'deleted') undead.push(object)
    // A young file without a row may be an upload that is still running.
    else if (!state && now.getTime() - object.modified.getTime() > DAY_MS) unknown.push(object)
  }
  return { unknown, undead, missing: [...missing] }
}
```

- **Missing** is the alarm: a customer has a page with nothing behind it. Look each one up again before anyone is woken, since a file may have been deleted properly while the listing ran.
- **Undead** means a deletion was recorded and did not happen.
- **Unknown** is where money hides. It is also where the temptation is greatest. Do not delete these automatically. The usual reason for an unknown file is a feature that never learned about the register, and its files are in use. Find the writer first, register its files with a normal expiry, and let the ordinary path remove them.

For a large bucket, use the store's inventory report instead of listing millions of keys.

## Prove that it worked

A nightly job that catches its own errors will report success while doing nothing. What should be watched is the result:

| Number | Healthy | A sign of trouble |
| --- | --- | --- |
| Bytes removed per run | Follows uploads, with a delay | Falls while the backlog grows |
| Age of the oldest object that is due | Under a day or two | Rises every day |
| Failed, as a share of the batch | Near zero | Steady, with the same ids |
| Uses that saved a condemned file | A few | Many, so the period is too short |
| Requests for missing files | Zero | Anything else |

The last two are about customers, and they matter more than the first three. If people keep rescuing files in the last week, the rule is wrong, and the savings it promises come from work that somebody still wanted.

For the money, take the total size of the bucket from the provider before and after. The sum of `bytes` in your own table is a claim, and the provider's figure is what gets billed. Expect a delay, for the reasons above. Then divide by something that grows with the business, such as stored gigabytes per active customer. That number shows whether the problem is solved or was only made smaller once.

## What deletion costs

Every file you remove takes a possibility with it. An invented example: a source costs 0.08 a month to keep, and one customer in fifty comes back after expiry to cut another clip. If keeping it for three more months costs 0.24 per project, then fifty projects cost 12, and the one customer who returns finds their work. If that customer pays 30 a month and leaves when the file is gone, the cheaper policy is the one with the larger bill.

So look at how often old files are opened, by kind and age, before choosing a number of days. Access logs or a simple `last_opened_at` are enough. Sometimes they show that the period can be much shorter. Sometimes they show that the expensive files are the ones people come back for.

And offer a way out. A download of everything before the end, a longer period on a higher plan, a message that names the date and the project. Customers accept that storage ends. They do not accept finding out afterwards.

## In which order

1. **Measure.** Size by kind and age, and how often each is opened.
2. **Stop the leaks.** Expire working files and incomplete uploads. Nobody has to approve that.
3. **Build the register,** and compare it with the bucket until the unknown files are explained.
4. **Agree on the rules,** in writing, and make the interface tell the truth about them.
5. **Run it dry,** and read the plan with the people who answer customers.
6. **Announce, condemn, wait, delete.** Small batches first.
7. **Watch the results,** and practise a rescue while files are still condemned.

Steps one and two often recover a good part of the money, without touching anything a customer owns. That makes them a good place to pause and ask how much further you need to go.

## What was tested

The code ran against PostgreSQL 19 and a simulated file store, and was type-checked in strict mode. The tests cover the dry runs, the limit on how much may go, a use that is added while the cleanup waits for the same row, a rescue and a renewal during the waiting period, a refusal once deletion has begun, an upload that never finished, missing files, a store that fails, a run that stopped halfway, and two runs at once. The version without the lock was tested too, and it condemned a file that was in use.

It was not run against a real bucket or a large library. Periods, batch sizes and limits are placeholders for your own.

## References

- [PostgreSQL: transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [PostgreSQL: explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [Amazon S3: managing the lifecycle of objects](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)
- [Amazon S3: aborting incomplete multipart uploads](https://docs.aws.amazon.com/AmazonS3/latest/userguide/abort-mpu.html)
- [Amazon S3: DeleteObject](https://docs.aws.amazon.com/AmazonS3/latest/API/API_DeleteObject.html)
- [Google Cloud Storage: soft delete](https://docs.cloud.google.com/storage/docs/soft-delete)
- [Google Cloud Storage: object lifecycle](https://docs.cloud.google.com/storage/docs/lifecycle)
- [Amazon CloudFront: invalidating files](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html)
- [Google SRE book: data integrity](https://sre.google/sre-book/data-integrity/)
