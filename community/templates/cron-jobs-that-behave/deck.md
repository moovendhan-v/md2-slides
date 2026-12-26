^ Scheduled jobs
# The job that nobody missed
Until the accounts were due

---
^ A true classic
# “When did it last run?”

:::stats style=boxed
- 41 | days without a run | after a server move
- 0 | alarms | nothing failed, because nothing started
- 1 | question from accounting | that's how we found out
:::

---
^ Read it from left to right
# Five fields

| Written | Runs |
|---|---|
| 15 3 * * * | Every day at 3:15 |
| */10 * * * * | Every ten minutes |
| 0 8 * * 1-5 | On weekdays at 8:00 |
| 0 0 1 * * | On the first of each month |
| 0 9 1 * 1 | On the first, and also on every Monday! |

---
^ The hour that doesn't exist
# Don't plan anything between 1 and 3 at night

:::cards style=outline cols=2
- sun | In spring | 2:30 is skipped, and so may be your job
- leaf | In autumn | 2:30 comes twice, and so may your job
:::

Or let the server run on UTC. Then every day has 24 hours.

---
^ It got slow, and met itself
# Only one at a time

:::terminal crontab
*/5 * * * * flock -n /tmp/sync.lock /opt/shop/sync.sh
:::

If the last run isn't done, this one ends at once. With several servers, the lock has to be in the database.

---
^ It stopped in the middle
# Running it again must be harmless

```sql {3|5}
INSERT INTO invoices (customer_id, month, total)
SELECT customer_id, '2027-03', sum(price)
FROM orders WHERE month = '2027-03'
GROUP BY customer_id
ON CONFLICT (customer_id, month) DO NOTHING;
```

One invoice for each customer and month. The database makes sure, not our luck.

---
^ Watch for silence
# An alarm when nothing happens

```bash backup.sh {2|3}
set -euo pipefail
pg_dump -Fc shop > /backup/shop.dump
curl -fsS -m 10 "$PING_URL"
```

The job says “I'm done”. If nobody has heard from it by 4:00, the watcher calls you.

---
^ For every new job
# Five lines in the README

:::list style=check
- What it does, and who needs it
- When it runs, and in which time zone
- How long it normally takes
- What happens if it runs twice
- How to start it by hand
:::
