<!-- layout: center -->
^ Proposal
# One repository instead of eleven
And what it would cost us
---
## One change, four pull requests
```mermaid
flowchart LR
  A[Change a field] --> B[types repo]
  B -->|publish| C[API repo]
  B -->|publish| D[web repo]
  B -->|publish| E[mobile repo]
```
Last month this took 6 days for a two-line change.
---
## What gets better, what gets harder
### Better
- One pull request per change
- One set of tools and versions
- Easy to find who uses what
|||
### Harder
- CI must know what changed
- Access rules per folder
- A big first move
---
## How the folders would look
```text repository
apps/
  api/
  web/
  mobile/
packages/
  types/
  ui/
tools/
```
---
## Try it before we decide
:::timeline style=h
- Week 1 | Move types and API
- Week 3 | Move web?
- Week 6 | Compare numbers?
- Week 7 | Decide?
:::
---
## We stop if
- CI for a small change takes over 10 minutes
- Two teams block each other more than once a week
- Developers vote against it after the trial
