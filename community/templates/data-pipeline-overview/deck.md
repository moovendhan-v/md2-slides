<!-- layout: center -->
^ Data platform
# From a click to a chart in 15 minutes
How our data pipeline works
---
## The journey
```mermaid
flowchart LR
  A[App events] --> I[Ingest]
  C[CRM] --> I
  I --> R[(Raw)]
  R --> K[Clean]
  K --> M[(Models)]
  M --> D[Dashboards]
  M --> S[Data science]
```
---
## Three layers, three promises
:::cards style=numbered cols=3
- tray | Raw | Exactly as it arrived, never changed
- broom | Clean | One name, one type, no duplicates
- table | Models | Ready to use, documented, tested
:::
---
## Bad data stops here
```yaml orders.yml {3|4|5-6}
model: orders
checks:
  - unique: order_id
  - not_null: customer_id
  - range: { column: total, min: 0 }
  - fresh: { within: 30 minutes }
```
---
## How fresh, how sure
| Table | Fresh within | Owner |
|---|---|---|
| orders | 15 min | Payments |
| customers | 1 day | Sales tools |
| page_views | 1 hour | Web |
---
## A number looks wrong?
1. Check the freshness on the status page
2. Look up the meaning in the data catalogue
3. Ask the owner in the data channel
