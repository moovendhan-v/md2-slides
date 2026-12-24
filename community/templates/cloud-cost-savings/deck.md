<!-- layout: center -->
^ FinOps review
# A third of our bill does nothing
Where it goes and how we get it back
---
## Every dollar has a path
```mermaid
sankey-beta
Bill,Compute,48
Bill,Database,27
Bill,Storage,15
Bill,Traffic,10
Compute,Used,26
Compute,Idle,22
Storage,Active,6
Storage,Old backups,9
```
---
## Quick wins this week
| Action | Saves per month | Risk |
|---|---|---|
| Delete 41 unused disks | $1,900 | None |
| Turn off test servers at night | $3,400 | Low |
| Keep logs for 30 days, not 365 | $2,200 | Ask legal |
---
## Bigger moves this quarter
:::cards style=accent cols=3
- arrows-in | Right-size | Half the servers run below 10% CPU
- calendar-check | Commit | One-year plan for the steady part
- snowflake | Cool down | Move old files to cold storage
:::
---
## Make cost a normal number
- Every resource has a team tag
- Cost sits next to latency on the dashboard
- Alert when a day costs 20% more than usual
---
<!-- layout: statement -->
^ Target
# $11,000 less each month by June
