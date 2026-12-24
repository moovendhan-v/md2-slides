<!-- layout: center -->
^ Architecture
# An agent that files our bug reports
What it may do, and what it may not
---
## The loop
:::flow style=cycle
- eye | Observe | Read the ticket
- brain | Decide | Pick one next step
- wrench | Act | Call one tool
- check | Check | Done, or again?
:::
---
## Its tools
| Tool | Can | Needs approval |
|---|---|---|
| search_logs | Read the last 7 days | No |
| find_similar | Read old tickets | No |
| create_issue | Write one issue | Yes |
| notify_team | Post in one channel | Yes |
---
## Trust nothing it reads
```mermaid
flowchart LR
  T[Ticket text<br/>untrusted] --> A[Agent]
  A --> P{Policy check}
  P -->|read| R[Runs at once]
  P -->|write| H[Person approves]
  P -->|other| X[Blocked]
```
---
## Hard limits
:::stats style=boxed
- 12 | Steps per ticket
- 90 s | Time per ticket
- $0.08 | Cost per ticket
- 0 | Ways to delete
:::
---
## When it fails, we can see why
- Every step and tool call is logged
- A run can be replayed with the same input
- One switch turns it off
