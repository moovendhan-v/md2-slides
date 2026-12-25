<!-- layout: center; titleSize: 8 -->
^ JavaScript, one thing at a time
# Who goes first?
A puzzle, one cook, and two waiting lines

---
^ The puzzle
# What does this print?

```js puzzle.js
console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");
```

Note: Let people vote before you go on. The answer is A D C B.

---
<!-- cols: 50 50 -->
^ The kitchen
# There is only one cook

### On the stove
The code that runs now. Nothing else happens until it is done.

### Waiting
Things that are ready, but have to wait for the cook.

|||

:::flow style=stack
- fire | Running now | the call stack
- star | First in line | promises
- hourglass | Second in line | timers, clicks, network
:::

---
<!-- layout: custom:code-with-notes -->
^ puzzle.js
# Now with the lines in mind
```js
console.log("A");            // (1)

setTimeout(() =>
  console.log("B"), 0);      // (4)

Promise.resolve().then(() =>
  console.log("C"));         // (3)

console.log("D");            // (2)
```
:::cards
- A | Runs at once
- D | Still the same script
- C | Promises go before timers
- B | Zero does not mean now
:::

---
^ When it hurts
# One long job, and the page is frozen

```js slow.js {2-4}
button.onclick = () => {
  for (const row of rows) {   // 200,000 rows
    draw(row);
  }
};
```

> [!WARNING] No click, no scroll and no typing until the loop is over.

---
^ The way out
# Work a little, then let others through

```js smooth.js {4}
button.onclick = async () => {
  for (let i = 0; i < rows.length; i += 500) {
    rows.slice(i, i + 500).forEach(draw);
    await new Promise((next) => setTimeout(next));
  }
};
```

---
^ Remember
# Three sentences are enough

:::cards style=numbered cols=3
- cooking-pot | One cook | One thing runs at a time
- queue | Two lines | Promises first, then timers
- hand-waving | Be polite | Give the cook back often
:::
