<!-- layout: center -->
^ Backend talk
# The fastest query is the one you skip
Caching, and how it bites back
---
## Every hop can remember
:::flow style=pipeline
- browser | Browser | 0 ms
- globe | CDN | 20 ms
- memory | App cache | 1–5 ms
- database | Database | 50+ ms
:::
---
## Cache-aside in eight lines
```ts products.ts {2-3|5|6}
async function getProduct(id: string) {
  const hit = await cache.get("product:" + id);
  if (hit) return hit;

  const product = await db.products.find(id);
  await cache.set("product:" + id, product, { ttl: 300 });
  return product;
}
```
---
## Which pattern when?
| Pattern | Good for | Watch out |
|---|---|---|
| Cache-aside | Read-heavy data | First request is slow |
| Write-through | Must be fresh | Slower writes |
| Write-behind | Many small writes | Loss on a crash |
---
## Three classic failures
:::cards style=accent cols=3
- users-three | Stampede | One key expires, 1,000 requests hit the database
- ghost | Stale data | The price changed, the cache did not
- hard-drives | Cold start | A restart empties everything at once
:::
---
## Defences
- Add random seconds to every expiry time
- Let one request refill, the others wait
- Serve old data while refreshing
- Measure the hit rate from day one
