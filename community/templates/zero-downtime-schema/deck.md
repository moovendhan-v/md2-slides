<!-- layout: center -->
^ Database
# Rename a column while people use it
Expand, migrate, contract
---
## The one-line change that takes you down
```sql danger.sql {1}
ALTER TABLE users RENAME COLUMN name TO full_name;
```
- Old servers still ask for `name`
- New servers ask for `full_name`
- During a deploy, both are running
---
## Four safe steps
:::flow style=steps
- plus | Expand | Add the new column
- copy | Dual write | Write to both
- arrows-clockwise | Backfill | Copy old rows
- minus | Contract | Drop the old one
:::
---
## Backfill in small batches
```sql backfill.sql {2|3-7|all}
-- repeat until no rows are updated
UPDATE users SET full_name = name
WHERE id IN (
  SELECT id FROM users
  WHERE full_name IS NULL
  LIMIT 1000
);
```
---
## Each step can be rolled back
| Step | Rollback | Wait before next |
|---|---|---|
| Expand | Drop the empty column | One deploy |
| Dual write | Turn off the flag | One day |
| Read from new | Read from old again | One week |
| Contract | None: check backups first | Done |
---
<!-- layout: statement -->
# Never change the schema and the code in one deploy
