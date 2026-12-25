<!-- layout: center; titleSize: 7 -->
^ A true kind of story
# It only broke on Sundays
One bug, three wrong ideas, one small zero

---
^ The symptom
# The weekly report was empty, sometimes

:::terminal cron.log
Sat 23:00  report ok     1204 rows
Sun 23:00  report ok     0 rows
Mon 23:00  report ok     1188 rows
:::

> [!WARNING] It says ok. That is the first bug.

---
^ What we believed
# Three good ideas, all wrong

:::cards style=numbered cols=3
- database | “The database is asleep” | It answered in 3 ms, all night
- clock | “It's the time zone” | It always is. Not this time
- cloud | “The server restarts” | On Tuesdays, not Sundays
:::

---
<!-- layout: custom:debugger-paused -->
^ week.js, line 3
# Then we looked instead of guessing
Sunday is day 0. And 0 is “nothing” to an if.
```js
function rowsFor(date) {
  const day = date.getDay();
  if (!day) return [];     // <- here
  return load(day);
}
```
:::cards
- date | Sun 14 June
- typeof day | "number"
- day | 0
:::

---
^ The fix
# Ask the question you mean

```diff week.js
 function rowsFor(date) {
   const day = date.getDay();
-  if (!day) return [];
+  if (day === undefined) return [];
   return load(day);
 }
```

---
<!-- layout: custom:test-runner -->
^ npm test week
# And make sure it stays gone
We test all seven days now. It costs nine milliseconds.
:::cards
- check | loads rows on a Monday | 2 ms
- check | loads rows on a Sunday | 2 ms
- check | says so when there is no date | 1 ms
- check | an empty report is an error | 4 ms
:::

---
^ Take home
# Three habits, not one hero

:::list style=number
- Look at the value before you explain it
- “ok, 0 rows” is not ok
- Test the edges: 0, empty, the last day
:::
