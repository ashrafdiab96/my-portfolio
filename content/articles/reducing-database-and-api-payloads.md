---
title: Reducing Database and API Payloads: A Real Optimization Case Study
summary: A slow page in a video product was moving data that nobody used. How I found it, what I changed from the SQL to the React list, and how to measure such work without fooling yourself.
category: Engineering Practice
tags: Performance, SQL, API design, TypeScript, React
editorial: 2026-10-18
published: 2026-12-27
status: published
---

The clips page is where Minvo customers review what the product made for them. It lists every clip made from one long video, and each clip can be played, edited and exported from there. For videos with many clips, it had become slow.

The usual answers to a slow page are a bigger database, a cache in front of it, or a rewrite of the list. I worked on this page in September 2026, and none of those was the fix. The page was slow mostly because of what it carried. The server read, joined, encoded and sent large saved documents to a list that needed a title, a status and a date.

This article is about finding that kind of problem and removing it, one layer at a time: the query, the API, the shared files, and the React list.

Some notes on the evidence first. The change to the clips page was mine, reviewed by colleagues. A later fix in our tracing code, described near the end, was a colleague's. One figure from Minvo appears below, with Minvo's approval, in the section on measuring. The SQL and TypeScript are not Minvo's code. I wrote them for this article and ran them against an invented dataset, and every other figure comes from that dataset or is marked as an example.

## First, find out which kind of slow it is

"The database is slow" is often said about requests in which the database is the fastest part. A response passes through several stages, and each has its own cure.

```text
One slow request, invented figures

access checks    40 ms ==
query runs       60 ms ===
rows arrive     200 ms ==========
map and parse   100 ms =====
encode JSON     160 ms ========
send to browser 140 ms =======
total           700 ms
```

In this example, a perfect index would improve 60 of the 700 milliseconds. Everything after the query grows with the size of the result, and an index does nothing for size.

| Stage | Grows with | Typical cure |
| --- | --- | --- |
| Query execution | Rows examined, sorting, temporary tables | Index, better join, smaller sort |
| Transfer from the database | Bytes selected | Select fewer columns |
| Mapping and parsing | Bytes and rows | Do not parse what you will not use |
| JSON encoding | Bytes, on the main thread in Node.js | Smaller response |
| Network to the browser | Bytes, and the customer's connection | Smaller response, compression |
| Browser work | Bytes parsed, components rendered | Less data, fewer renders |

Compression only helps with one of these rows. The server still has to read, build and encode the full response before it can compress it.

To see the stages, measure them separately. A few lines are enough to start:

```ts
type Timings = Record<string, number>

export async function timed<T>(timings: Timings, name: string, work: () => T | Promise<T>): Promise<T> {
  const start = performance.now()
  try {
    return await work()
  } finally {
    timings[name] = (timings[name] ?? 0) + performance.now() - start
  }
}

/** For example: "db;dur=12.1, map;dur=3.4, json;dur=48.0" */
export const serverTiming = (timings: Timings) =>
  Object.entries(timings)
    .map(([name, ms]) => `${name};dur=${ms.toFixed(1)}`)
    .join(', ')
```

Sent as a [`Server-Timing`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing) header, the result appears in the browser's network panel, beside the request it belongs to. Restrict it to staff or to staging, since it tells strangers how your backend works.

Log one more number with it: the size of the response. Duration and bytes together usually point at the cause. If slow requests are also the large ones, start with the data and leave the server alone.

## What the page was carrying

A clip has saved settings: captions, layout, colours, cuts, and the words of the transcript with their timing. They are stored as one JSON document in one column. The editor needs all of it. A list needs almost none of it.

Four habits had grown around that column, and each was reasonable when it was written:

1. **The list endpoint returned the whole document for every version of every clip.** One screen used a single field from it, to tell an untouched draft from an edited one.
2. **The same query joined the history of view counts** to calculate a maximum. Every history row carried the document along until the grouping removed the copies.
3. **Every card asked for its own details** after the list had loaded, although the list already contained them.
4. **Every card loaded files that belonged to the whole video**, such as the waveform and the transcript, to show a few seconds of them.

Each one multiplies something. More clips meant more documents, more joined rows, more requests and more repeated downloads. That is why short videos can feel fine while long ones do not, and why this kind of problem hides in development, where test data is small.

```flow
Before: the heavy document travels through every layer, and each card asks again.
Database: Clips, documents and history in one query
API: Full documents for the whole list
Page: List of cards
Each card: Own details | Whole transcript | Whole waveform
```

```flow
After: the list is light, and heavy data is loaded once, when it is needed.
Database: Light list | Totals in their own query
API: !Documents only on request
Page: One list, passed to the cards
When opened: One document | Shared transcript | Shared waveform
```

## The SQL: a wide column and a multiplying join

Here is the shape of the problem, reduced to four invented tables: `clips`, `renders` with a large `settings` column, `posts`, and `post_stats` with one row per post and hour.

```sql
SELECT c.id AS clip_id, c.title, r.id AS render_id, r.status, r.settings,
       p.id AS post_id, MAX(s.views) AS views
FROM clips c
JOIN renders r ON r.clip_id = c.id
LEFT JOIN posts p ON p.render_id = r.id
LEFT JOIN post_stats s ON s.post_id = p.id
WHERE c.episode_id = ?
GROUP BY r.id, p.id
ORDER BY MAX(r.updated_at) DESC;
```

It is correct, and it reads well. It also joins each post to its entire history while `settings` is part of the row. In my test data, 160 renders become more than 13,000 joined rows, and the server needs a temporary table on disk to group them. The result is 160 rows again, so nothing in the output shows how much work was done.

The two problems need separate fixes. The first step is to give the totals their own query:

```sql
SELECT post_id, MAX(views) AS views
FROM post_stats
WHERE post_id IN (?)
GROUP BY post_id;
```

The second is to stop selecting the document, and to take only the field the list uses:

```sql
SELECT c.id AS clip_id, c.title, r.id AS render_id, r.status, p.id AS post_id,
       CASE WHEN JSON_VALID(CONVERT(r.settings USING utf8mb4))
            THEN JSON_UNQUOTE(JSON_EXTRACT(CONVERT(r.settings USING utf8mb4), '$.versionId'))
       END AS version_id
FROM clips c
JOIN renders r ON r.clip_id = c.id
LEFT JOIN posts p ON p.render_id = r.id
WHERE c.episode_id = ?
ORDER BY r.updated_at DESC, r.id DESC, p.id DESC;
```

The `JSON_VALID` check looks fussy, but it matters. In MySQL, [`JSON_EXTRACT` raises an error](https://dev.mysql.com/doc/refman/8.4/en/json-search-functions.html) when its input is not valid JSON, so one damaged document would take down the whole list.

### Extraction saves the transfer, not the read

Extracting a field in SQL has a limit that is easy to miss. The database still has to load the full document to find the field inside it. The bytes no longer leave the server, but they are still read.

If the list is opened often, give the field a column of its own:

```sql
ALTER TABLE renders ADD COLUMN version_id VARCHAR(64) NULL;
```

The application writes it together with the document, in the same statement, and a one-time update fills the old rows. A [stored generated column](https://dev.mysql.com/doc/refman/8.4/en/create-table-generated-columns.html) can do the same without application code. Either way the list no longer needs the document at all. InnoDB can keep long values [outside the main row](https://dev.mysql.com/doc/refman/8.4/en/innodb-row-format.html), so a query that leaves them out can also avoid reading them. MySQL's own advice for tables like this goes a step further, and suggests [moving the large column to a separate table](https://dev.mysql.com/doc/refman/8.4/en/optimize-blob.html).

To compare the options, I built a dataset with 160 renders, about 30 KB of settings each, and 90 history rows per post:

| Query, on invented data | Sent by the server | Median time |
| --- | --- | --- |
| Original: document and history join | 4.75 MB | 1,073 ms |
| Document, without the history join | 4.75 MB | 883 ms |
| History join, without the document | 6.5 KB | 6.5 ms |
| Field extracted from JSON, no join | 5.7 KB | 39 ms |
| Field in its own column, no join | 5.7 KB | 1 ms |
| Totals in their own query | 2.1 KB | 3 ms |

Read this table for its shape and not for its speed. It is one laptop, a local MariaDB 10.4 server, a command-line client whose own reading time is included, and eleven runs each. Your numbers will differ.

The shape is useful, though. The join on its own is harmless here, and the document on its own is most of the cost. Together they are worse than either. Had I only removed the join, which looked like the obvious mistake, most of the problem would have stayed. And extraction and a separate column send the same number of bytes, although one takes far longer, which is the read you cannot see in the network panel.

## The API: let the caller say what it needs

Changing the query is the easy half. An endpoint has callers, and some of them do need the document.

I made the heavy part optional. The input gained a flag that says whether to include the document, and the output always contains the light field. The default stayed as it was, so no existing caller changed its behaviour on the day of the release. The list then asked for the light version.

That default is a compromise. It is the safe choice for a system with callers you do not fully know, and it leaves the slow path as the one people get by accident. If I designed the endpoint today, I would have two: a list that cannot return documents, and a detail endpoint that returns one. A flag can be forgotten, while a type without the field cannot.

A smaller response also changes what a missing value means. Before, "no document" meant that the clip had never been saved. Afterwards it could also mean "you did not ask". Code that treats the second as the first will create a fresh draft over somebody's edits. So every decision that depended on the presence of the document, such as the filter for edited clips, had to move to the light field. This is the part most worth reviewing, more than the query.

### One query per question, not per row

With the totals in their own query, it is tempting to call it once for every post. That is the N+1 problem: one query for the list and one more for each row in it. Collect the ids first, ask once, and join in memory:

```ts
type RenderRow = { renderId: number; status: string; versionId: string | null; postId: number | null }
type Queries = {
  listRenders(episodeId: number): Promise<RenderRow[]>
  viewsByPost(postIds: number[]): Promise<Map<number, number>>
}

export async function listClips(episodeId: number, queries: Queries) {
  const rows = await queries.listRenders(episodeId)
  const postIds = [...new Set(rows.flatMap(({ postId }) => (postId === null ? [] : [postId])))]
  const views = postIds.length ? await queries.viewsByPost(postIds) : new Map<number, number>()

  // null means "no statistics yet". Zero would claim that nobody watched.
  return rows.map((row) => ({
    ...row,
    views: row.postId === null ? null : (views.get(row.postId) ?? null),
  }))
}
```

Check for the empty list. `IN ()` is a syntax error in MySQL, and new customers are the ones who would see it.

The same pattern existed in the browser, where it is easier to overlook because no single request is slow. Each card fetched its own project after the page had already fetched all of them. The fix was to pass each card its row from the list. No data loader or new library was needed, only the question "who already has this?".

There is one trap. A card must know whether the list is still loading. If it reads "not here yet" as "this clip has no draft", it will start creating one. So the list passes down two things: the row, and whether loading has finished. A failed request is a third state, and must not look like an empty list.

Browsers added requests of their own. When a page calls an API on another origin, many requests are preceded by a [preflight](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS). Unless the server says otherwise, the browser may remember the answer for [only five seconds](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Access-Control-Max-Age). One header with a longer time removes most of them. The price is that a stricter rule reaches open tabs only after that time has passed.

## Pages that do not lose rows

A light list is cheap enough to load completely, which the filters on this page need. The endpoint returns at most a fixed number of items, so the client has to ask for page after page. That is where the order of the rows starts to matter.

The order was by last change. Rendering creates many rows within the same second, so many rows had equal timestamps. When rows tie, MySQL is [free to return them in any order](https://dev.mysql.com/doc/refman/8.4/en/limit-optimization.html), and the order may differ from one page to the next.

This is easy to dismiss as theoretical, so I tested it with the dataset above, where up to 40 rows share a timestamp:

| `ORDER BY` | Rows returned over 8 pages | Different rows |
| --- | --- | --- |
| `updated_at DESC` | 160 | 124 |
| `updated_at DESC, id DESC` | 160 | 160 |

Without a tiebreaker, 36 rows were never returned, and others came back twice in their place. The total was right, so a count would not have caught it. The fix is to end every paged order with a unique column.

The loop itself needs a limit, and it should fail loudly when it reaches it:

```ts
type Page<T> = { items: T[]; total: number }

const MAX_PAGES = 20

export async function fetchAll<T>(getPage: (page: number) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const next = await getPage(page)
    items.push(...next.items)
    if (next.items.length === 0 || items.length >= next.total) return items
  }
  // An incomplete list that looks complete is worse than an error.
  throw new Error(`Stopped after ${MAX_PAGES} pages with ${items.length} items`)
}
```

A fixed order does not solve everything. If a row is added or changed between two requests, page numbers shift, and a row can still be missed. For a list that changes while people read it, continue [from the last row seen](https://use-the-index-luke.com/no-offset) instead of from a page number. For one video's clips, loaded within a moment, page numbers were good enough.

## Shared files: a small cache with limits

Every clip needs the words spoken in it, and they come from one transcript file for the whole video. The backend downloaded that file again for each clip, and kept a few seconds of it.

This is a good case for a cache in memory, for three reasons:

- **The content never changes.** Each transcript has its own address, and a new transcription gets a new one. There is nothing to invalidate, which is usually the hard part.
- **Requests arrive together.** Opening the page asks for the same file many times within a second or two, so even a short lifetime catches nearly all of them.
- **Losing it is harmless.** After a restart, the first request downloads the file again.

Without limits, such a cache is a memory leak with a good reputation. It needs a maximum number of entries, a maximum size and a maximum age. It also has to store the running download, and not only the finished result. Otherwise thirty cards that ask at the same moment all find it empty.

```ts
type Loaded<T> = { value: T; bytes: number }
type Entry<T> = { pending: Promise<Loaded<T>>; bytes: number; expiresAt: number }
type Limits = { maxEntries: number; maxBytes: number; ttlMs: number }

/** Loads each key once for everyone who asks. Bounded by count, size and age. */
export function sharedLoader<T>(
  load: (key: string) => Promise<Loaded<T>>,
  { maxEntries, maxBytes, ttlMs }: Limits,
  now: () => number = Date.now,
) {
  const entries = new Map<string, Entry<T>>() // Oldest use first.
  let totalBytes = 0

  const drop = (key: string, entry: Entry<T>) => {
    if (entries.get(key) !== entry) return // Already evicted or replaced.
    entries.delete(key)
    totalBytes -= entry.bytes
  }

  return async (key: string): Promise<T> => {
    const known = entries.get(key)
    if (known && known.expiresAt > now()) {
      entries.delete(key) // Move to the "recently used" end.
      entries.set(key, known)
      return (await known.pending).value
    }
    if (known) drop(key, known)

    const entry: Entry<T> = { pending: load(key), bytes: 0, expiresAt: now() + ttlMs }
    entries.set(key, entry)
    try {
      const { value, bytes } = await entry.pending
      if (entries.get(key) === entry) {
        entry.bytes = bytes
        totalBytes += bytes
      }
      for (const [oldKey, old] of entries) {
        if (entries.size <= maxEntries && totalBytes <= maxBytes) break
        drop(oldKey, old)
      }
      return value
    } catch (error) {
      drop(key, entry) // The next caller should try again, not inherit the failure.
      throw error
    }
  }
}
```

I tested it with thirty simultaneous callers, a failed download, expiry, eviction by count and by size, and a value larger than the whole budget, which is returned but not kept.

Know what it does not do:

- **It is per process.** Four backend processes may download a file four times. That is still far from once per clip, and a shared cache would be one more system to run. We decided against adding one.
- **The size limit is approximate.** It counts the bytes of the file. Parsed objects take more memory than that, and downloads still in progress are not counted.
- **It knows nothing about permissions.** Check that the caller may see the video first, and only then ask the cache. If the key describes a file and not a user, a missing check would serve one customer's words to another.
- **Callers share one object.** If one of them changes it, all of them see the change. Treat cached values as read-only.

The waveform had the same problem in the browser, and the same idea solved it there: one shared download per video, started only when something needs to draw it.

## The list: mount less, render less

With less data to carry, the remaining work was in React. Each card contains a video player, a transcript and several dialogs. Two rules made the difference.

**Do not mount what nobody is looking at.** A card starts as a placeholder of the same size. The real one replaces it when an [`IntersectionObserver`](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API) reports that it has stayed on screen for a moment. Without that short delay, scrolling quickly to the end would start every player on the way. The first card is mounted at once, because waiting there only makes the page look slower.

**Do not pass a changed value to a card that has not changed.** The list knew which clip was playing, and gave that id to every card. Pressing play therefore changed a prop on all of them. The cards only needed to know whether they were the one:

```tsx
const ClipCard = memo(function ClipCard({ clip, isPlaying, style, onPlay }: CardProps) {
  return (
    <button aria-pressed={isPlaying} style={{ fontFamily: style.font }} onClick={() => onPlay(clip.id)}>
      {clip.title}
    </button>
  )
})

export function ClipList({ clips, font }: { clips: Clip[]; font: string }) {
  const [playingId, setPlayingId] = useState<number | null>(null)
  // A new object on every render would defeat memo for every card.
  const style = useMemo(() => ({ font, captions: true }), [font])

  return clips.map((clip) => (
    <ClipCard
      key={clip.id}
      clip={clip}
      isPlaying={clip.id === playingId} // Not playingId: that would change for every card.
      style={style}
      onPlay={setPlayingId}
    />
  ))
}
```

In a test with 40 cards, starting the first clip renders one card. Switching to another renders two, the old one and the new one. Rendering the parent again renders none.

[`memo`](https://react.dev/reference/react/memo) compares props by identity, so one new object or function in the list of props is enough to cancel it. Look for three things: objects built during render, callbacks written in place, and deep copies. A list that is copied through JSON "to be safe" hands every card a new object each time, and does expensive work to get there.

React describes `memo` as an optimisation and not a guarantee, so the page must be correct without it. That rule deserves a check of your own code first. Our card wrote values onto the shared clip object while it was rendering, so the change leaked into other parts of the page. Whether they saw it depended on when the card last rendered, which is exactly what memoisation changes. I replaced the write with a copy that belongs to the card.

I did not add virtualisation, which keeps only the visible rows in the document. Placeholders were enough at this size. For lists of thousands, it would be the next step.

## When the measuring tool is part of the problem

Later, a colleague looked into slow requests that did ask for the documents. The database spans inside it were short, and the time was lost in between.

The cause was our own tracing. A helper recorded the arguments and results of traced functions. The document column reached it as binary data, and the helper wrote it into the trace as text, one number for every byte. The request waited for that. The colleague's fix records a short marker in place of the content.

I like this example because it breaks a comfortable assumption. Traces are supposed to show where the time goes. Here they did, but as gaps between the spans. If the spans do not add up to the request, look at the code that has no span. That includes the code that makes the spans.

## Measuring without misleading yourself

It is easy to produce an impressive percentage from this kind of work, and hard to produce a fair one. If a query stops returning a 30 KB document and returns a short id, the reduction for that column is about 99.9 percent, whatever the page feels like. That number is true and says very little. It is not the reduction of the response, which contains other fields. It is not the page's loading time, and it is certainly not the infrastructure bill.

Here is the real figure from this work, with its scope. For the heaviest video we measured in production, the settings column alone carried 20.43 MB through the old list query. The new query returns a short version id for each row instead. That comes to about 12.5 KB, which is a calculation from the number of rows and the length of an id, and not a second measurement. It is a reduction of about 99.9 percent **for that one column, in that one query, for that one video**. This is also the extreme case. A typical video has less to lose, so it gains far less in absolute terms.

The scope belongs in the sentence. "This column went from 20.43 MB to about 12.5 KB in the list query for our heaviest measured video" is a claim that somebody can check. "We made the page 99.9 percent lighter" is not.

Some rules I try to follow:

- **Measure a typical case and the worst case.** Averages hide the customers with many clips, and they are the ones who feel the problem.
- **Use percentiles for time.** The median shows a normal visit, and the 95th percentile shows whether the slow ones improved.
- **Change one thing at a time,** or at least measure the parts separately, as in the table above. Otherwise you will not know which change to keep.
- **Repeat, and throw the first run away.** Caches in the database, the operating system and the browser all make the second run faster.
- **Count requests and bytes as well as time.** They hardly vary between runs, so they make good regression tests. Time does not.
- **Say what was not measured.**

The last one applies to me. For this change I can point to the data that the query stopped returning, and to tests that prove the repeated requests are gone. I do not have a controlled comparison of the full page before and after, from a customer's point of view. So this article does not say how much faster it became. I should have recorded that before I started, because it cannot be recovered later.

## Proving that nothing got lost

Performance work deletes data on purpose, and that makes it risky. A page that loads quickly and shows the wrong draft is worse than a slow one. These checks earned their place:

| Risk | Test |
| --- | --- |
| The light and the heavy version disagree | Same data through both, compare every shared field |
| The totals changed when the join was removed | Compare old and new results for posts with many, one and no history rows |
| One damaged document breaks the list | Store invalid JSON and an empty document, expect a row with no version |
| A page boundary loses rows | Many equal timestamps, read all pages, compare ids |
| An old response replaces a newer one | Switch videos while a request is running, and let the first finish last |
| An error looks like "no clips" | Fail the request, expect an error state and no new drafts |
| Saved edits are overwritten | Open a clip whose latest version has no document, expect the edits to survive |
| The cache remembers a failure | Fail once, then succeed |

I ran the first four against the invented dataset. For the query, use a real database in these tests. A mock returns whatever you tell it to, and would have agreed with the version that loses rows.

To keep the gain, test the payload too. A test that fails when the list contains a `settings` field, or when it goes over a size limit for a known dataset, will stop the next person who adds "just one more field". Without it, a list endpoint collects fields for years.

## What it cost

The page now has more parts. There are two shapes of the same data, and a developer has to know which one they hold. There is a cache with limits that somebody chose, and will have to revisit. A field may live both in the document and in its own column, and the two can disagree if a future change writes only one of them. And there is a longer list of states in the browser, because "not loaded", "failed" and "empty" are now different things.

I think that is a good exchange for a page people use all day. For an internal screen that opens twice a week, I would remove the wide column from the query and stop there. That step alone had the best ratio of effort to effect.

## Where to look first

If you have a slow page now, this is the order I would follow. For finding out which part of the whole product to look at first, see [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs).

1. Look at the size of the response before its duration.
2. Find the largest field, and ask which screen uses it.
3. Run the query without that field, then without each join, and compare.
4. Count the requests for one page load. Look for the same address more than once.
5. Check what an error, an empty list and a missing value look like to the code that reads them.
6. Add an index, a cache or a larger server if it is still slow.

Most of the improvement came from a question that needs no tooling: who uses this? For most of the data on this page, the answer was "nobody, yet".

The page belongs to the product described in the [Minvo case study](/work/minvo). The test approach follows the one in [Migrating Five Python Microservices into a NestJS Monorepo](/writing/migrating-python-microservices-to-nestjs).

## References

- [MySQL: optimizing for BLOB types](https://dev.mysql.com/doc/refman/8.4/en/optimize-blob.html)
- [MySQL: LIMIT query optimization](https://dev.mysql.com/doc/refman/8.4/en/limit-optimization.html)
- [MySQL: InnoDB row formats](https://dev.mysql.com/doc/refman/8.4/en/innodb-row-format.html)
- [MySQL: generated columns](https://dev.mysql.com/doc/refman/8.4/en/create-table-generated-columns.html)
- [MDN: Server-Timing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing)
- [MDN: Access-Control-Max-Age](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Access-Control-Max-Age)
- [React: memo](https://react.dev/reference/react/memo)
- [Use The Index, Luke: paging without OFFSET](https://use-the-index-luke.com/no-offset)
