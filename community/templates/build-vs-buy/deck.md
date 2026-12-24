---
tool: a search engine
---
<!-- layout: center -->
^ Decision
# Should we build ${tool}, or buy it?
Decide today, review in a year
---
## Is it what makes us special?
```mermaid
flowchart LR
  A{Why customers<br/>choose us?} -->|yes| B[Build]
  A -->|no| C{Product<br/>covers 80%?}
  C -->|yes| D[Buy]
  C -->|no| E{Open source<br/>base?}
  E -->|yes| F[Adapt]
  E -->|no| B
```
---
## Three years, honestly counted
| Cost | Build | Buy |
|---|---|---|
| Start | $180k | $25k |
| Yearly | $90k, half a team | $60k licence |
| Three years | **$450k** | **$205k** |
| First result | 5 months | 3 weeks |
---
## Risks on both sides
### Build
- The one expert leaves
- We stop at “good enough”
|||
### Buy
- The price doubles
- They close, or get sold
- Our data sits elsewhere
---
## Our way out
> [!NOTE] All calls go through our own thin interface. Changing the vendor means changing one module.
- Weekly export of our data
- Contract for one year, not three
---
<!-- layout: statement -->
^ Recommendation
# Buy now, own the interface
