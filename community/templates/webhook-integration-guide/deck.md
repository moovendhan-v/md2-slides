<!-- layout: center -->
^ Integration guide
# We call you
Receiving webhooks from our platform
---
## What happens
```mermaid
sequenceDiagram
  participant P as Our platform
  participant Y as Your server
  participant J as Your job queue
  P->>Y: POST event + signature
  Y->>Y: Check the signature
  Y->>J: Store it
  Y-->>P: 200 within 5 seconds
  J->>J: Do the work
```
---
## An event
```json order.paid
{
  "id": "evt_8f2k1",
  "type": "order.paid",
  "created": "2027-04-02T09:14:00Z",
  "data": { "order_id": "ord_551", "total": 4200 }
}
```
---
## Check it is really us
```js verify.js {3|5-6}
import { createHmac, timingSafeEqual } from "node:crypto";

const expected = createHmac("sha256", secret).update(rawBody).digest();
const given = Buffer.from(req.headers["x-signature"], "hex");
const same = given.length === expected.length && timingSafeEqual(given, expected);
if (!same) return res.sendStatus(401);
```
---
## If you don't answer
| Try | After |
|---|---|
| 2 | 1 minute |
| 3 | 10 minutes |
| 4 | 1 hour |
| 5 | 6 hours, then we email you |
---
## Test before you launch
- [ ] The same event twice changes nothing
- [ ] Events in the wrong order still work
- [ ] A bad signature gets a 401
- [ ] A slow job does not block the answer
