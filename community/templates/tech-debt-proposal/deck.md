<!-- layout: center -->
^ Proposal
# Six weeks that give us back every Friday
Paying down the debt in our checkout code
---
## What the debt costs today
:::stats style=bar
- 11 h | Lost per developer each month
- 3x | Longer to change checkout
- 7 | Hotfixes last quarter
:::
Note: Count hours from tickets, not from memory.
---
## Interest grows with every feature
:::csv style=line
Release,Days to ship a small change
v1,2
v2,3
v3,5
v4,8
v5,12
:::
---
## Not all debt is worth paying
```mermaid
quadrantChart
  x-axis Rarely touched --> Changed weekly
  y-axis Low pain --> High pain
  quadrant-1 Fix now
  quadrant-2 Watch
  quadrant-3 Leave alone
  quadrant-4 Fix while there
  Checkout rules: [0.85, 0.9]
  Old admin page: [0.15, 0.7]
  Email templates: [0.3, 0.2]
  Date helpers: [0.8, 0.35]
```
---
## The plan
:::timeline style=h
- Week 1 | Tests around checkout
- Week 3 | Split the rules engine?
- Week 5 | Delete the old path?
- Week 6 | Measure again?
:::
> [!TIP] Features keep shipping: two of five developers work on this.
---
<!-- layout: statement -->
^ The ask
# Two developers, six weeks, one target
A small checkout change ships in 3 days, not 12.
