^ Postgres, 14:05 on a Tuesday
# Who is holding the lock?
Nothing moves, and the processor is bored

---
^ The scene
# One forgot to finish, all others wait

```mermaid
flowchart LR
  A[Ana: BEGIN, UPDATE, lunch] --> L((Row 42))
  B[Checkout 1 waits] --> L
  C[Checkout 2 waits] --> L
  D[Checkout 3 waits] --> L
```

---
^ Step 1
# Ask who waits for whom

```sql blocked.sql {4}
SELECT waiting.pid, waiting.query, blocker.pid AS blocked_by,
       blocker.state, now() - blocker.xact_start AS open_for
FROM pg_stat_activity waiting
JOIN pg_stat_activity blocker
  ON blocker.pid = ANY (pg_blocking_pids(waiting.pid));
```

> [!NOTE] If the state is “idle in transaction”, somebody opened a transaction and walked away.

---
^ Step 2
# Ask politely first

| Command | What it does |
|---|---|
| pg_cancel_backend(pid) | Stops the query. The connection stays |
| pg_terminate_backend(pid) | Ends the connection, and undoes its open work |

Look at what it is doing before you end it. Undoing a long change can take a while too.

---
^ Postgres notices, and ends one of the two
# A deadlock: each holds what the other needs

```mermaid
flowchart LR
  T1[Transfer 1] -->|has| A((Account A))
  T1 -.->|wants| B((Account B))
  T2[Transfer 2] -->|has| B
  T2 -.->|wants| A
```


---
^ The cure
# Always lock in the same order

```sql transfer.sql {3-5}
BEGIN;
-- the lowest id first, in every transfer
SELECT id FROM accounts
WHERE id IN (7, 42)
ORDER BY id FOR UPDATE;

UPDATE accounts SET balance = balance - 50 WHERE id = 42;
UPDATE accounts SET balance = balance + 50 WHERE id = 7;
COMMIT;
```

---
^ So that it can't last
# Three limits, set today

```sql limits.sql
ALTER ROLE app SET lock_timeout = '3s';
ALTER ROLE app SET statement_timeout = '30s';
ALTER ROLE app SET idle_in_transaction_session_timeout = '60s';
```

An error after three seconds can be tried again. A page that hangs is closed.

---
^ Afterwards
# Rules for short transactions

:::list style=check
- No call to another service between BEGIN and COMMIT
- Change big tables in small portions
- Set a short lock_timeout before every migration
- An alert for transactions older than a minute
:::
