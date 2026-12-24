<!-- layout: center -->
^ Database clinic
# 4 seconds to 3 milliseconds
Reading a query plan, and fixing it
---
## The patient
```sql orders.sql
SELECT id, total
FROM orders
WHERE customer_id = 42 AND status = 'open'
ORDER BY created_at DESC
LIMIT 20;
```
---
## Ask the database what it does
:::terminal explain analyze
Limit  (actual time=4021.7 ms)
  Sort  (created_at DESC)
    Seq Scan on orders
      Filter: customer_id = 42 AND status = 'open'
      Rows Removed by Filter: 7,999,961
:::
It reads eight million rows to find 39.
---
## An index is a sorted copy
- Put columns you compare with `=` first
- Then the column you sort by
- Then nothing: each index slows down writes
|||
```sql fix.sql
CREATE INDEX CONCURRENTLY
  orders_open_by_customer
ON orders (
  customer_id,
  status,
  created_at DESC
);
```
---
## Why your index is ignored
| Query | Problem |
|---|---|
| WHERE lower(email) = … | Index is on email, not lower(email) |
| WHERE name LIKE '%son' | It cannot start in the middle |
| WHERE status = 'done' | 95% of rows match, a scan is cheaper |
---
<!-- layout: statement -->
# Look at the plan before you guess
