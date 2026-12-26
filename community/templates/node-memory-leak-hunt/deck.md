^ Node.js
# Somebody is keeping everything
How to find a memory leak in an hour

---
^ The picture everybody knows
# It climbs, falls over, and climbs again

:::chart style=line
- Mon | 210
- Tue | 480
- Wed | 790
- Thu | 1100
- Fri | 220
- Sat | 510
:::

Memory in MB. On Friday, it was restarted by the platform, not by us.

---
^ Is it really a leak?
# High is fine. Higher every time is not

:::cards style=iconLeft cols=2
- wave-sine | Normal | Goes up, is cleaned, and comes back to the same floor
- trend-up | A leak | The floor itself rises, however quiet it is
:::

---
^ Step 1
# Make it happen on your own computer

:::terminal zsh
$ node --inspect --max-old-space-size=300 server.js
$ npx autocannon -d 60 http://localhost:3000/products
FATAL ERROR: Reached heap limit
:::

A small limit turns a week of waiting into a minute.

---
^ Step 2
# Three pictures, then compare

:::flow style=steps
- camera | Snapshot 1 | After warming up
- lightning | Load | 1,000 requests
- camera | Snapshot 2 | Same place
- arrows-left-right | Compare | What is new?
:::

In Chrome, open chrome://inspect, then Memory. Sort the comparison by “Retained Size”.

---
^ Step 3
# It is nearly always one of these

| Suspect | How it looks |
|---|---|
| A cache without an end | A Map with a key for every user |
| Listeners in a request | emitter.on(…) without off |
| Timers that go on | setInterval that nobody clears |
| Closures | A small function that holds a large object |

---
^ Found
# Five innocent lines

```js prices.js {1|4}
const cache = new Map();

export async function price(user, id) {
  const key = user.id + ":" + id + ":" + Date.now();
  if (!cache.has(key)) cache.set(key, await load(user, id));
  return cache.get(key);
}
```

The time is in the key. So nothing is ever found again, and nothing is ever removed.

---
^ Fixed is when you can show it
# Before you close the ticket

:::list style=check
- The same load, and the floor stays level
- The cache has a largest size and a time to live
- An alarm watches the floor, not the peaks
- The restart every night is switched off
:::
