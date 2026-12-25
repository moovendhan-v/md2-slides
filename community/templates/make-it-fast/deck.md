<!-- layout: center; titleSize: 8 -->
^ A performance story
# 4 seconds is a long time
Try it: count to four, and look at an empty page

---
<!-- cols: 45 55 -->
^ Measure first
# Where did the time go?

We changed nothing for a day. We only watched.

> [!TIP] Look at the slowest one in twenty, not at the average.

|||

:::chart style=bar
- Database | 2600
- Pictures | 900
- Our own code | 300
- Everything else | 200
:::

---
<!-- layout: custom:latency-ladder -->
^ Why the database hurts
# We asked 50 times
Bars show the order, not the scale. Fifty small trips are one long journey.
:::cards
- Our own memory | 0.0001 ms
- One query | 2 ms
- One query with its trip | 50 ms
- Ten of them | 500 ms
- Thirty of them | 1500 ms
- Fifty, one after another | 2500 ms
:::

---
^ Change one
# Ask once, for everything

```diff orders.ts
-for (const order of orders) {
-  order.items = await db.items(order.id);
-}
+const items = await db.itemsFor(orders.map((o) => o.id));
+for (const order of orders) order.items = items[order.id];
```

---
^ Change two
# Send the picture that fits

```html list.html
<img
  src="mug-400.webp"
  width="400" height="300"
  loading="lazy"
  alt="A blue mug">
```

---
^ The proof
# From four seconds to one

:::chart style=column
- Before | 4000
- One query | 1550
- Small pictures | 950
:::

---
^ What we left alone
# Fast enough is a decision

:::cards style=outline cols=3
- code | Our own code | 0.3 seconds. Nobody would notice
- stack | A new framework | Not where the time went
- hard-drives | Bigger servers | They would wait just as long
:::
