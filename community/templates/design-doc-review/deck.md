<!-- layout: center -->
^ Design review
# Move image resizing out of the API
Author · Reviewers · Decision needed by Friday
---
## Context
- Resizing runs inside the upload request
- A 20 MB photo blocks a worker for 9 seconds
- Uploads are 4% of traffic and 38% of CPU time
Note: Everyone should agree on the problem before you show a solution.
---
## Goals and non-goals
### Goals
- Upload answers in under 500 ms
- Resizing can fail without losing the photo
- No change for API clients
|||
### Non-goals
- New image formats
- Moving old images
- A public image service
---
## The design
```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant Q as Queue
  participant W as Worker
  C->>A: Upload photo
  A->>Q: Resize job
  A-->>C: 202 Accepted
  Q->>W: Deliver job
  W->>A: Sizes ready
```
---
## Options we rejected
| Option | Why it looked good | Why not |
|---|---|---|
| Bigger servers | No code changes | Cost doubles, spikes remain |
| Resize in the browser | No server work | Old phones run out of memory |
| Do nothing | Free | We miss the uptime goal each month |
---
## Where I need your help
:::cards style=numbered cols=3
- question | Retries | How long do we retry a broken file?
- question | Ordering | May sizes appear one at a time?
- question | Ownership | Who gets paged for the queue?
:::
