<!-- layout: center -->
^ Reorganisation proposal
# Teams that can finish something alone
Fewer hand-overs, clearer ownership
---
## Today a feature visits four teams
```mermaid
journey
  title One feature, from idea to release
  section Design
    Wait for a designer: 2: Product
  section Build
    Backend builds: 4: Backend
    Wait for frontend: 1: Frontend
  section Ship
    Wait for ops: 1: Ops
    Release: 4: Ops
```
---
## Four kinds of teams
:::cards style=outline cols=2
- path | Product team | Owns one customer journey, end to end
- stack | Platform team | Tools the others use without asking
- lifebuoy | Coaching team | Teaches a skill, then leaves
- atom | Specialist team | One very hard part, such as pricing
:::
---
## Who works with whom
| Team | Works with | How |
|---|---|---|
| Checkout | Platform | Uses it as a service |
| Search | Coaching | Pairs for six weeks |
| Checkout | Pricing | Through one clear API |
---
## People first, then boxes
- Everyone is asked for a first and second wish
- Nobody gets a new manager by email
- On-call moves only after four weeks of handover
---
<!-- layout: statement -->
^ We will know it worked
# When a team ships without a meeting
