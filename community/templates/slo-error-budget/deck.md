<!-- layout: center -->
^ Reliability
# How unreliable are we allowed to be?
SLOs and error budgets for our team
---
## Three words, one idea
:::flow style=stack
- ruler | SLI | What we measure: share of requests under 300 ms
- target | SLO | What we aim for: 99.9% over 30 days
- handshake | SLA | What we promise customers: 99.5%, or money back
:::
---
## 99.9% still allows 43 minutes
:::math
budget = (1 - 0.999) \times 30 \times 24 \times 60 = 43.2 \text{ min}
:::
| Target | Allowed per 30 days |
|---|---|
| 99% | 7 h 12 min |
| 99.9% | 43 min |
| 99.99% | 4 min 19 s |
---
## Alert on burn rate, not on blips
| Burn rate | Budget gone in | Response |
|---|---|---|
| 14x | 2 days | Page someone now |
| 6x | 5 days | Page in working hours |
| 1x | 30 days | Nothing, as planned |
---
## What the budget decides
### Budget left
- Ship as often as you like
- Try the risky migration
- Run a game day
|||
### Budget gone
- Reliability work comes first
- Only fixes go out
- Review what burned it
---
## Start on Monday
1. Pick one user journey
2. Measure it for two weeks
3. Set a target a bit below today's level
4. Agree who acts when the budget runs out
