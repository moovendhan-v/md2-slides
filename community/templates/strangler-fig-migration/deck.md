<!-- layout: center -->
^ Legacy replacement
# Grow the new system around the old one
No rewrite. No launch night.
---
## Why not start over?
- The old system earns money every day
- Nobody remembers all of its rules
- A rewrite shows its value only at the very end
|||
> [!WARNING] With a rewrite you build every feature twice and learn nothing until launch day.
---
## Put a proxy in front
```mermaid
flowchart LR
  U[Users] --> P{Proxy}
  P -->|/invoices| N[New service]
  P -->|everything else| L[Legacy app]
  N --> D[(New database)]
  L --> O[(Old database)]
```
---
## One route at a time
:::flow style=cycle
- magnifying-glass | Pick | One small route
- code | Build | Beside the old one
- arrows-split | Shift | 1%, 10%, 100%
- trash | Delete | The old code
:::
---
## Which route goes first?
| Route | Risk | Change rate | Order |
|---|---|---|---|
| PDF export | Low | Low | 1: learn the process |
| Invoices | Medium | High | 2: biggest gain |
| Login | High | Low | Last |
---
## How far are we?
:::chart style=rings
- Traffic moved | 42
- Routes moved | 28
- Old code deleted | 19
:::
Note: Track deleted code. Without it you simply own two systems.
