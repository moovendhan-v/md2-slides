<!-- layout: center; titleSize: 7 -->
^ For everyone who builds a checkout
# One cent is missing
And somebody has to find it at the end of the month

---
^ The famous line
# Try it in any browser

:::terminal node
> 0.1 + 0.2
0.30000000000000004
> 1.005 * 100
100.49999999999999
:::

> [!WARNING] It is not a bug in JavaScript. Most languages count like this.

---
^ Why
# Some numbers don't fit

You can't write one third with decimals. It never ends: 0.3333…

A computer has the same trouble with one tenth. It writes down something very close, and moves on.

---
^ Rule one
# Count the smallest coins

```ts price.ts {2}
type Money = {
  amount: number;      // 1999 means 19.99
  currency: "EUR" | "USD" | "JPY";
};
```

> [!NOTE] Careful: the yen has no cents, and some currencies have three decimals.

---
^ Rule two
# Share the bill, and lose nothing

```ts split.ts {3-4}
function split(amount: number, people: number) {
  const each = Math.floor(amount / people);
  const left = amount - each * people;
  return Array.from({ length: people }, (_, i) => each + (i < left ? 1 : 0));
}

split(1000, 3); // [334, 333, 333]
```

---
<!-- layout: custom:till-receipt -->
^ Rule three
# Round once, at the end
Decide with the people who do the books where that is: for each line, or for the whole bill. Then write it down.
:::cards
- 3 pens | 2.97
- 1 notebook | 4.49
- Tax, rounded once | 1.42
- Total | 8.88
:::

---
^ Before anyone pays
# Test the odd ones

:::list style=check
- Nothing in the basket
- One cent
- Ten euros for three people
- A voucher that is worth more than the order
- Money back for half of it
:::
