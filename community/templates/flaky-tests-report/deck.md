<!-- layout: center -->
^ CI health
# 14 tests that cry wolf
What flaky tests cost us, and the way out
---
## The price of “just run it again”
:::stats style=big
- 212 | Re-runs last month
- 53 h | Waiting for CI
- 17% | Of red builds are false alarms
:::
---
## Why they flake
:::chart style=donut 14
- Timing | 6
- Shared data | 4
- Real network | 2
- Dates | 1
- Order | 1
:::
---
## The most common one
```ts save.test.ts {3|6}
// before
await click("Save");
await sleep(500);

// after
await click("Save");
await expect(page.getByText("Saved")).toBeVisible();
```
---
## Our new rule
:::flow style=pipeline
- eye | Detect | Fails, then passes
- tag | Ticket | Owner on day 1
- wrench | Fix | Within a week
- trash | Or remove | No zombies
:::
---
<!-- layout: statement -->
# A red build must mean something is broken
