<!-- layout: center -->
^ Safer releases
# Deploying is not releasing
Ship the code now, turn it on when you are ready
---
## From one percent to everyone
:::chart style=column
- Hour 0 | 1
- Hour 1 | 5
- Hour 4 | 25
- Day 1 | 50
- Day 2 | 100
:::
Percent of users on the new version.
---
## The machine decides first
```yaml rollout.yaml {2|3-5|6}
steps:
  - traffic: 5%
    check:
      error_rate: below 1%
      p95_latency: below 400ms
    on_failure: rollback
```
---
## Flag, canary or blue-green?
| Way | Undo in | Costs | Use for |
|---|---|---|---|
| Feature flag | Seconds | Clean-up work | New features |
| Canary | Minutes | Good metrics | Risky backend changes |
| Blue-green | Minutes | Double servers | Big upgrades |
---
## Flags are debt with a due date
- Every flag has an owner and an end date
- Remove it within 30 days after full release
- Test both sides until then
---
<!-- layout: statement -->
# If rollback is scary, release smaller
