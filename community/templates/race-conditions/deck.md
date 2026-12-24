<!-- layout: center -->
^ Bugs you can't reproduce
# We sold seat 14A twice
Race conditions, explained
---
## It looked harmless
```ts book.ts {2|3|4}
async function book(seat: string, user: string) {
  const s = await db.seats.find(seat);
  if (s.takenBy) throw new Error("taken");
  await db.seats.update(seat, { takenBy: user });
}
```
---
## Two people, the same moment
```mermaid
sequenceDiagram
  participant A as Anna
  participant D as Database
  participant B as Ben
  A->>D: Is 14A free?
  B->>D: Is 14A free?
  D-->>A: Yes
  D-->>B: Yes
  A->>D: Take it
  B->>D: Take it
```
---
## Let the database decide
```sql book.sql {3}
UPDATE seats
SET taken_by = 'anna'
WHERE id = '14A' AND taken_by IS NULL;
```
One row changed: you got it. Zero rows: somebody was faster.
---
## Three tools
| Tool | Idea | Cost |
|---|---|---|
| Atomic update | Check and write in one step | Almost none |
| Version number | Write only if nobody changed it | A retry |
| Lock | One at a time | Waiting, deadlocks |
---
## A test that catches it
```ts book.test.ts {1-2|3}
const people = Array.from({ length: 50 }, (_, i) => "user" + i);
const all = await Promise.allSettled(people.map((p) => book("14A", p)));
expect(all.filter((r) => r.status === "fulfilled")).toHaveLength(1);
```
