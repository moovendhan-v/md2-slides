^ When others are slow
# Stop waiting. Ask again, but nicely
Timeouts, retries, backoff and the switch that turns it off

---
^ How one slow service stops all
# Everyone is on hold

:::flow style=pipeline
- clock | Reviews are slow | 30 s instead of 30 ms
- hourglass | Product page waits | Out of connections
- shopping-cart | The shop waits | For the product page
- fire | Nothing works | Because of the stars
:::

---
^ Rule 1
# No call without an end

```js reviews.js {2}
const answer = await fetch(url, {
  signal: AbortSignal.timeout(800),
});
```

> [!WARNING] The default is often “for ever”, or some minutes. Look it up for your database, your cache and your HTTP client.

---
^ Rule 2
# Inside is shorter than outside

:::flow style=stack
- browser | The browser waits | 10 s
- globe | The gateway waits | 8 s
- storefront | The shop waits | 5 s
- star | Each call for reviews | 0.8 s, two tries
:::

Otherwise you still work on an answer that nobody is waiting for.

---
^ Rule 3: a random pause, or they all come back at once
# Ask again, later and not all together

```js retry.js {5|6-7}
export async function retry(job, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await job(); }
    catch (error) {
      if (i === tries || !canRetry(error)) throw error;
      const longest = Math.min(5000, 100 * 2 ** i);
      await sleep(Math.random() * longest);
    }
  }
}
```

---
^ Not everything
# May I try this again?

| What came back | Again? |
|---|---|
| No connection, 503 | Yes |
| 429 | Yes, after the time in Retry-After |
| 400, 401, 404 | No, it will not get better |
| A timeout while paying | Only with an idempotency key |

---
^ Careful
# Three layers that each try three times

:::stats style=big
- 27 | requests for one click | 3 × 3 × 3
:::

Retry in one place, close to the call that failed.

---
^ Rule 4: meanwhile, show the page without stars
# If it is down, leave it alone

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: half of the calls fail
  Open --> HalfOpen: after 30 seconds
  HalfOpen --> Closed: a test call works
  HalfOpen --> Open: it fails
```
