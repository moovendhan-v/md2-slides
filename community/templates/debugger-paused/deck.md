<!-- layout: custom:debugger-paused -->
^ total.js, line 4
# The moment 10 + 5 became 105
The last row is the one to look at: the price from the form is text, not a number.
```js
function total(cart) {
  let sum = 0;
  for (const item of cart) {
    sum = sum + item.price;   // <- here
  }
  return sum;
}
```
:::cards
- cart.length | 2
- item.name | "Mug"
- sum | 10
- item.price | "5"
:::
