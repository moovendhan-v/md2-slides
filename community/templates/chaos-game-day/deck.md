<!-- layout: center -->
^ Game day
# Today we break the database on purpose
Staging, 14:00 to 16:00
---
## The experiment
:::cards style=accent cols=3
- lightbulb | Hypothesis | If the primary dies, writes return within 60 seconds
- lightning | Injection | Stop the primary node, without warning the team
- eye | Signal | Failed checkouts per minute
:::
---
## Who does what
| Role | Job | Must not |
|---|---|---|
| Game master | Injects the failure, keeps time | Give hints |
| Responders | Handle it like a real incident | Look at the script |
| Observer | Writes down every step | Help |
---
## Stop at once if
> [!DANGER] Production shows any error above normal.
> [!DANGER] Data in staging cannot be restored.
> [!WARNING] Responders are stuck for more than 20 minutes.
---
## What happened
:::terminal timeline
14:02  primary stopped
14:03  alert fired: checkout errors
14:07  responder opens the wrong runbook
14:11  replica promoted by hand
14:12  writes are back
:::
---
## Debrief
### Held up
- Alert within 60 seconds
- No data lost
|||
### Broke
- Failover was not automatic
- The runbook named an old host
---
<!-- layout: statement -->
^ Next
# Fix failover, then play it again in a month
