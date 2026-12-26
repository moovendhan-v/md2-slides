^ You already run it
# Redis can do more than remember
Five small problems, and what to type

---
^ Pick by problem
# What are you trying to do?

| Problem | Type | Commands |
|---|---|---|
| Count views | String | INCR |
| Top ten players | Sorted set | ZADD, ZRANGE |
| Who is online? | Set | SADD, SCARD |
| A shopping cart | Hash | HSET, HGETALL |
| Work for later | Stream | XADD, XREADGROUP |

---
^ Leaderboard
# The top ten, without sorting anything

:::terminal redis-cli
> ZADD scores 420 ana 380 ben 510 cleo
(integer) 3
> ZINCRBY scores 100 ben
"480"
> ZRANGE scores 0 1 REV WITHSCORES
1) "cleo"
2) "510"
3) "ben"
4) "480"
:::

---
^ Count without a race
# Read, add, write is one step too many

```js views.js {2|6}
// two visitors at once: one is lost
await redis.set("views", Number(await redis.get("views")) + 1);

// Redis does one thing at a time
// so this is always right
await redis.incr("views");
```

---
^ It saves work. It does not guard money
# One job at a time

```js lock.js {1-2|4-7}
const mine = crypto.randomUUID();
const got = await redis.set("lock:report", mine, { NX: true, PX: 60_000 });

if (got) {
  await makeReport();
  await releaseIfMine("lock:report", mine);
}
// longer than a minute? Then a second one starts
```

---
^ Habits
# Three things that make it slow

:::cards style=numbered cols=3
- magnifying-glass | KEYS * | It looks at everything, and all others wait. Use SCAN
- package | One huge value | Reading 5 MB for one field. Split it
- infinity | No expiry date | Memory only grows. Decide for each key
:::

---
^ What if it restarts?
# Know what you would lose

:::flow style=steps
- lightning | Cache | Nothing. It fills up again
- sign-in | Sessions | Everybody signs in again
- shopping-cart | Carts | Angry customers. Save them elsewhere too
- receipt | Orders | Never only here
:::
