<!-- layout: center -->
^ API protection
# Slow down, please
How rate limiting works, and how to pick one
---
## Why we limit
- One script must not take everyone down
- Costs stay predictable
- Password guessing becomes useless
---
## A bucket of tokens
```mermaid
flowchart LR
  T([10 tokens per second]) --> B[(Bucket<br/>holds 50)]
  R[Request] --> Q{Token left?}
  B --> Q
  Q -->|yes| A[Handle it]
  Q -->|no| X[429 Too Many Requests]
```
---
## Four algorithms
| Algorithm | Bursts | Memory | Fair at the edges |
|---|---|---|---|
| Fixed window | Double at the edge | Tiny | No |
| Sliding log | Exact | High | Yes |
| Sliding counter | Close to exact | Small | Mostly |
| Token bucket | Allowed, up to a cap | Small | Yes |
---
## Tell the client what to do
```http 429 response {1|2|3-4}
HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0
```
---
## A polite client
```js retry.js {3|4-5}
async function call(url, tries = 5) {
  const res = await fetch(url);
  if (res.status !== 429 || tries === 0) return res;
  const wait = Number(res.headers.get("Retry-After") ?? 1);
  await sleep(wait * 1000 + Math.random() * 500);
  return call(url, tries - 1);
}
```
