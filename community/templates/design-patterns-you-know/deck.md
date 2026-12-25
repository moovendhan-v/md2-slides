<!-- layout: custom:red-circle-page -->
^ Five of them, ten lines each
# Patterns you know
You have written all of these. Now you learn their names.

---
<!-- layout: custom:red-circle-page -->
^ Why names?
# “Make it an adapter”
One word instead of a drawing on the board.
:::cards
- They are shortcuts for talking | Not a list to tick off
- They were found, not invented | People saw the same shape again and again
- Many are now one function | The book is from 1994, and languages grew
:::

---
<!-- layout: custom:red-circle-page -->
^ Strategy
# Swap the rule
The checkout doesn't know how shipping is priced. It only asks.
```js
const shipping = {
  standard: () => 4.9,
  express: (kg) => 9 + kg * 2,
  pickup: () => 0,
};

const price = shipping[choice](weight);
```
:::cards
- You see it as | An object full of functions, instead of a long “if”
:::

---
<!-- layout: custom:red-circle-page -->
^ Observer
# Tell me when
The sender doesn't know who listens. It can be nobody.
```js
const listeners = new Set();

export const onSale = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const sold = (item) =>
  listeners.forEach((fn) => fn(item));
```
:::cards
- You see it as | addEventListener, stores, webhooks
:::

---
<!-- layout: custom:red-circle-page -->
^ Adapter
# One plug for all
Their names stop here. If the provider changes, this file does too, and no other.
```js
export const weather = async (city) => {
  const r = await provider.get(city);
  return {
    degrees: r.main.temp_c,
    rain: r.pop > 0.5,
  };
};
```
:::cards
- You see it as | The file around somebody else's API
:::

---
<!-- layout: custom:red-circle-page -->
^ Decorator
# Wrap it
The same function, with a little more. You can stack them.
```js
const withRetry = (fn, n = 3) =>
  async (...args) => {
    for (let i = 1; ; i++)
      try { return await fn(...args); }
      catch (e) { if (i === n) throw e; }
  };

const load = withRetry(fetchOrders);
```
:::cards
- You see it as | Middleware, and every “with…”
:::

---
<!-- layout: custom:red-circle-page -->
^ And when not?
# Leave it out
A pattern is an answer. Wait for the question.
:::cards
- There is only one case | One strategy is a function
- You explain it for ten minutes | Then it isn't a shortcut
- “We might need it later” | Later you will know more
:::
