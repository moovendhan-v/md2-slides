<!-- layout: center; titleSize: 8 -->
^ JavaScript in plain words
# Functions remember
That is all a closure is. The rest is examples

---
^ The backpack
# It takes along what it can see

```js counter.js {2,3}
function counter() {
  let n = 0;
  return () => ++n;
}

const next = counter();
next(); // 1
next(); // 2
```

---
<!-- layout: custom:nested-layers -->
^ Where is n?
# The door is closed, but n is still inside
Only the small function has a key. That is why nobody else can break it.
:::cards
- The file | next lives here
- counter() | has finished long ago
- Its backpack | n is 2, and waits
- () => ++n | the only way in
:::

---
^ The famous puzzle
# Why does it say 3, 3, 3?

```js puzzle.js {1|2|all}
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i));
}
```

> [!NOTE] There is one `i` for everybody. When they look, it is already 3.

---
^ Solved
# One word gives each its own

```js solved.js {1}
for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i));
}
// 0, 1, 2
```

---
^ You know them already
# Two closures you used today

:::cards style=accent cols=2
- cursor-click | A click handler | It remembers which row it belongs to
- hourglass | Wait until I stop typing | It remembers the timer from last time
:::

---
<!-- layout: center -->
^ One sentence to keep
# A function plus what it could see
when it was made
