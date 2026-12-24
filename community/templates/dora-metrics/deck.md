<!-- layout: center -->
^ Delivery review
# Are we getting faster and safer?
The four DORA metrics, this quarter
---
## This quarter at a glance
:::stats style=boxed
- 4.2/day | Deployments | +31%
- 19 h | Lead time | -8 h
- 7% | Change failure rate | -2%
- 38 min | Time to restore | -14 min
:::
---
## Where lead time goes
:::chart style=bar
- Review wait | 9
- CI | 4
- Coding | 3
- Deploy wait | 2
- Deploy | 1
:::
Median hours for one change. Waiting is more than half of it.
---
## What we changed
- Review reminders after 4 hours
- CI split into 6 parallel jobs
- Deploys without a release manager
|||
> [!SUCCESS] Failed changes went down while deployments went up.
---
## Use them as a mirror, not a target
:::cards style=iconLeft cols=1
- prohibit | Never rank people | These describe a system, not a person
- scales | Read all four together | Speed alone hides broken releases
- trend-up | Compare with yourself | Other teams have other systems
:::
---
<!-- layout: statement -->
^ Next quarter
# Halve the wait for a review
