<!-- layout: center; titleSize: 7 -->
^ No big rewrite
# Clean up without breaking it
Four steps. The tests stay green all the way

---
^ Before
# It works. Nobody dares to touch it

```js price.js magic
function price(o) {
  let p = 0;
  for (let i = 0; i < o.l.length; i++) {
    p += o.l[i].p * o.l[i].q;
  }
  if (o.c && o.c.v && p > 50) p = p * 0.9;
  if (p < 30) p += 4.9;
  return p;
}
```

---
^ Step 0
# First, write down what it does today

:::terminal npm test price
ok  two mugs cost 20, plus shipping
ok  over 30, shipping is free
ok  members save 10% over 50
ok  an empty order costs 4.90   (is that right?)
:::

> [!TIP] You are not testing what it should do. You are testing what it does.

---
^ Step 1
# Give things their names

```js price.js magic
function price(order) {
  let sum = 0;
  for (const line of order.lines) {
    sum += line.price * line.quantity;
  }
  if (order.customer?.isMember && sum > 50) sum = sum * 0.9;
  if (sum < 30) sum += 4.9;
  return sum;
}
```

---
^ Step 2
# Let every rule speak for itself

```js price.js magic
const goods = (order) =>
  order.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

const discount = (order, sum) =>
  order.customer?.isMember && sum > 50 ? sum * 0.1 : 0;

const shipping = (sum) => (sum < 30 ? 4.9 : 0);
```

---
^ Step 3
# Now the story fits in three lines

```js price.js {3-5} magic
function price(order) {
  const sum = goods(order);
  const reduced = sum - discount(order, sum);
  return reduced + shipping(reduced);
}
```

---
^ What we did not do
# No new features on the way

:::list style=check
- Every step was its own commit
- The tests ran after each one
- The odd empty order is a separate ticket
- Anybody could have stopped us at any time, with working code
:::
