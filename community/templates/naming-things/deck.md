<!-- layout: center; titleSize: 8 -->
^ let data2 = temp;
# Naming things
It is hard. Let's make it a little easier

---
^ A test
# What does this do?

```js mystery.js
function process(data, flag) {
  const res = [];
  for (const d of data)
    if (d.t > flag) res.push(d);
  return res;
}
```

---
^ The same code
# And now?

```js clear.js
function ordersAfter(orders, date) {
  const later = [];
  for (const order of orders)
    if (order.time > date) later.push(order);
  return later;
}
```

> [!SUCCESS] Nothing changed for the computer. Everything changed for you.

---
<!-- layout: custom:split-diff -->
^ small rules
# From tired names to good ones
Say it out loud. If you have to explain it, look for another.
:::cards
- list | openInvoices
- timeout = 30 | timeoutSeconds = 30
- isNotDisabled | isEnabled
- handleStuff() | sendReminder()
- usrMgrSvc | userService
:::

---
^ How long?
# As long as its life

:::cards style=outline cols=3
- arrow-right | One line | `i` is fine
- brackets-curly | One function | One or two words
- globe | The whole project | As many as it needs
:::

---
^ Speak like the business
# One thing, one word

If support says “parcel”, sales says “shipment” and the code says “package”, then every meeting starts with a translation.

:::list style=dot
- Ask the people who do the work
- Write the word down, with one sentence
- Rename the code. Your editor can do it
:::

---
^ A game for Friday
# Guess the function

:::list style=number
- Everyone picks one function from our code
- Read out only its name
- The others say what it does
- Wrong? Then find a better name together
:::
