<!-- layout: center; titleSize: 6.5 -->
^ useEffect, and when to leave it
# Do you need that effect?
Most of the time: no

---
^ What it is for
# To keep something outside in step

:::cards style=iconLeft cols=2
- plugs-connected | A connection | Open it, and close it again
- map-trifold | A map or a chart | A library that doesn't know React
- browser | The browser | The title, or a key press
- x-circle | Not for | Working out a value from other values
:::

---
<!-- cols: 50 50 -->
^ One
# You can work it out

```jsx before.jsx
const [full, setFull] =
  useState("");
useEffect(() => {
  setFull(first + " " + last);
}, [first, last]);
```

|||

```jsx after.jsx
const full =
  first + " " + last;
```

---
^ Two
# Somebody clicked

```jsx buy.jsx {2-3}
function buy() {
  addToCart(product);
  showMessage("It is in your cart");
}
```

> [!TIP] If a click caused it, do it in the click. An effect only knows that something changed, not why.

---
^ Three
# Start again for another person

```jsx profile.jsx {1}
<Profile key={userId} userId={userId} />
```

A new key means a new component. All of its state starts from zero, with no effect to clear it.

---
^ A good one
# When you do need it, clean up

```jsx chat.jsx {4}
useEffect(() => {
  const chat = connect(roomId);
  chat.open();
  return () => chat.close();
}, [roomId]);
```

---
^ Before you write one
# Three questions

:::list style=number
- Can I work it out while I draw?
- Did a person do something? Then it belongs there
- What do I have to undo when this goes away?
:::
