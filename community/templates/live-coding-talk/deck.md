<!-- layout: center; titleSize: 8 -->
^ Live coding, no typing
# Wait for it…
We build debounce, from nothing, in five steps

Note: The code slides use magic move. Click, and only the new lines appear.

---
^ The problem
# Every key press is a request

:::terminal the log while typing “lamp”
GET /search?q=l
GET /search?q=la
GET /search?q=lam
GET /search?q=lamp
:::

> [!NOTE] Three of these four answers are thrown away.

---
^ Step 1
# Start with a wrapper that does nothing

```ts debounce.ts magic
export function debounce(run: () => void) {
  return () => {
    run();
  };
}
```

---
^ Step 2
# Do it later

```ts debounce.ts magic
export function debounce(run: () => void, wait: number) {
  return () => {
    setTimeout(run, wait);
  };
}
```

---
^ Step 3
# Forget the one before

```ts debounce.ts magic
export function debounce(run: () => void, wait: number) {
  let timer: ReturnType<typeof setTimeout>;
  return () => {
    clearTimeout(timer);
    setTimeout(run, wait);
  };
}
```

Note: Ask the room: what is still wrong? The timer is never stored.

---
^ Step 4
# Spot the bug, then keep the timer

```ts debounce.ts {5} magic
export function debounce(run: () => void, wait: number) {
  let timer: ReturnType<typeof setTimeout>;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(run, wait);
  };
}
```

---
<!-- layout: custom:test-runner -->
^ npm test debounce
# Now let the tests talk
:::cards
- check | runs once after many calls | 12 ms
- check | waits for the quiet moment | 9 ms
- check | runs again the next time | 14 ms
- minus | passes the arguments on | your turn
:::

---
<!-- layout: center -->
^ Homework
# One test is still skipped
Pass the arguments on, then remove the skip
