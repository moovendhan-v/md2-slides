^ A true classic
# One click, two payments
How to make a request that may safely come twice

---
^ What happened
# The answer got lost, not the request

```mermaid
sequenceDiagram
  participant A as App
  participant S as Shop
  A->>S: Pay 49.00
  Note over S: Paid, saved
  S--xA: OK (lost in a tunnel)
  A->>S: Pay 49.00
  Note over S: Paid again
```

---
^ Why we can't just stop trying
# Three things can go wrong, and they look the same

:::cards style=numbered cols=3
- paper-plane-tilt | It never arrived | Trying again is right
- gear | It failed on the way | Trying again is maybe right
- check-circle | It worked, but the answer is lost | Trying again costs money
:::

---
^ The idea
# Give the click a name

```js checkout.js {2|6}
// made once, when the page opens
const key = crypto.randomUUID();

const pay = () => fetch("/api/payments", {
  method: "POST",
  headers: { "Idempotency-Key": key },
  body: JSON.stringify(cart),
});
```

However often it is sent, it stays the same click.

---
^ On the server
# Let the database say no

```sql payments.sql {3|6}
CREATE TABLE payment_requests (
  customer_id bigint NOT NULL,
  key         uuid   NOT NULL,
  status      text   NOT NULL DEFAULT 'started',
  answer      jsonb,
  PRIMARY KEY (customer_id, key)
);
```

---
^ Then
# Insert first, ask later

```sql pay.sql {3}
INSERT INTO payment_requests (customer_id, key)
VALUES ($1, $2)
ON CONFLICT DO NOTHING;
```

> [!TIP] Zero rows inserted? Then we know this click. Don't look first and insert later: two requests can look at the same moment.

---
^ Second time
# What do we answer?

| We find | We answer |
|---|---|
| Finished | The same answer as the first time |
| Still running | 409, try again in a second |
| The same key, another amount | 422, something is wrong in the app |

---
^ Pass it on
# The key has to travel to the bank

:::flow style=pipeline
- device-mobile | App | Makes the key
- storefront | Shop | Saves the key
- credit-card | Payment provider | Gets a key too
:::

Most payment providers accept one. Without it, a crash between “paid” and “saved” still charges twice.

---
^ Try it
# Four tests that find the gap

:::list style=check
- Send it twice, one after the other
- Send it ten times at once
- Stop the server right after the payment
- Send the same key with another amount
:::
