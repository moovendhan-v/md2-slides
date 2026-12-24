<!-- layout: center -->
^ Observability
# Logs you can ask questions
From sentences to structured events
---
## At 3 a.m. this doesn't help
:::terminal app.log
Payment failed
Error: timeout
Payment failed
retrying...
done
:::
Which customer? Which provider? How often?
---
## One event, all the facts
```json event {2|4-6|7}
{
  "event": "payment_failed",
  "level": "error",
  "order_id": "ord_551",
  "provider": "bank_b",
  "duration_ms": 5003,
  "trace_id": "7c9e12"
}
```
---
## Now you can ask
```sql query
SELECT provider, count(*) AS failures
FROM logs
WHERE event = 'payment_failed'
GROUP BY provider
ORDER BY failures DESC;
```
|||
| Provider | Failures |
|---|---|
| bank_b | 412 |
| bank_a | 9 |
| card_x | 3 |
---
## Levels mean something
:::cards style=iconLeft cols=1
- warning-octagon | Error | A person must look at it
- warning | Warn | Unusual, but we coped
- info | Info | A business event happened
:::
---
## Never log
- Passwords, tokens and card numbers
- Whole request bodies
- Personal data you don't need to fix a problem
|||
> [!WARNING] Logs are copied to more places than your database.
