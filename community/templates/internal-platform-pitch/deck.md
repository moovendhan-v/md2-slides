<!-- layout: center -->
^ Platform team
# A new service in ten minutes, not ten days
The case for a paved road
---
## A new service today
:::flow style=steps
- ticket | Day 1 | Ask for a repository
- cloud | Day 3 | Ask for cloud access
- shield | Day 6 | Security review
- rocket | Day 10 | First deploy
:::
---
## Every team solves it again
:::stats style=big
- 14 | Different CI setups
- 9 | Ways to log
- 31% | Of time goes to plumbing
:::
---
## The paved road
```mermaid
flowchart LR
  D[Developer] --> C[platform new shop]
  C --> R[Repository]
  C --> P[Pipeline]
  C --> M[Dashboards]
  C --> S[Secrets]
```
You can leave the road. You then maintain your own path.
---
## Built like a product
:::cards style=iconLeft cols=1
- users | Our customers are developers | We interview five of them each month
- smiley | Nobody is forced | If teams don't choose it, we got it wrong
- ruler | We measure | Time to first deploy, and how happy people are
:::
---
<!-- layout: statement -->
^ The ask
# Three people for two quarters
We stop if fewer than four teams use it by then.
