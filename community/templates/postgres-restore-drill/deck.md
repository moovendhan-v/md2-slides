^ Postgres
# We have backups. Do we have a restore?
An exercise for one afternoon

---
<!-- layout: statement -->
# A backup that nobody has restored is a hope

---
^ Two questions for the business, not for us
# How much may we lose, and how long may it take?

:::cards style=outline cols=2
- clock-counter-clockwise | Data we may lose | RPO. With one backup each night, it is up to a day of orders
- timer | Time until we are back | RTO. It starts at the alarm, not when the restore starts
:::

---
^ Know what you have
# A dump is not the only kind

| | pg_dump | Base backup and WAL |
|---|---|---|
| Copies | One database, as SQL objects | The whole server, as files |
| Goes back to | The moment of the dump | Any moment since the backup |
| Into a newer version | Yes | No |
| Good for | Moving, small databases | The day something goes wrong |

---
^ The small one
# Restore a dump into an empty database

:::terminal bash
$ pg_dump -Fc -d shop -f shop.dump
$ createdb shop_drill
$ time pg_restore -j 4 --no-owner -d shop_drill shop.dump
real    11m42s
:::

Write the time down. That number is what you came for.

---
^ The big one
# Back to one minute before the mistake

```ini postgresql.conf {1|2|3}
restore_command = 'cp /backup/wal/%f "%p"'
recovery_target_time = '2027-03-04 14:06:00+00'
recovery_target_action = 'pause'
```

Put the base backup in place, add an empty file named recovery.signal, and start the server. It stops at that minute, so you can look first.

---
^ “It started” is not enough
# Check that it is really our data

```sql check.sql
SELECT count(*), max(created_at) FROM orders;
SELECT count(*) FROM customers WHERE email IS NULL;
SELECT extname, extversion FROM pg_extension;
```

> [!TIP] Then point a test copy of the app at it, and place one order.

---
^ Every three months
# The drill, on one page

:::list style=check
- Somebody else does it than last time
- Only the written steps are used, no memory
- The backup is fetched with the emergency account
- The time is measured and compared with the goal
- What was missing in the steps is added the same day
:::
