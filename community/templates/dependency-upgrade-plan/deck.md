---
lib: the framework
from: v4
to: v6
---
<!-- layout: center -->
^ Upgrade plan
# From ${from} to ${to} in three weeks
Without a long-lived branch
---
## Why now
> [!WARNING] Security fixes for ${from} stop on 30 June.
- Two libraries we need already require ${to}
- New hires have never used ${from}
---
## What breaks
| Change | Places | Automatic? |
|---|---|---|
| Router renamed | 212 | Yes, with a script |
| Config format | 1 | By hand |
| Old lifecycle hooks | 34 | Half of them |
| Plugin API | 3 | By hand, hard |
---
## Small steps on main
```mermaid
flowchart LR
  A[Fix warnings on old version] --> B[Go to v5]
  B --> C[Run the scripts]
  C --> D[Replace plugins]
  D --> E[Go to v6]
```
---
## Run the script, read the diff
:::terminal codemod
$ npx upgrade-tool router src/
212 files changed, 0 errors
$ npm test
1,904 passed, 6 failed
:::
---
## If it goes wrong
- Each step is its own release
- Roll back one step, not three weeks
- Stop and talk if a step takes over 3 days
