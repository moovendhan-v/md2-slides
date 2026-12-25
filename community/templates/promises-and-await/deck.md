<!-- layout: center; titleSize: 8 -->
^ JavaScript that waits
# I promise
What await really does, and when it makes you slow

---
^ A promise has a life
# It settles once, and never again

:::cards style=accent cols=3
- hourglass | Pending | The request is on its way
- check-circle | Fulfilled | It worked, and here is the value
- warning | Rejected | It didn't, and here is the reason
:::

> [!NOTE] Await it twice, and you get the same answer twice. It doesn't ask again.

---
<!-- cols: 50 50 -->
^ The same thing twice
# Two ways to say “and then”

```js then.js
getUser(7)
  .then((u) => getCart(u))
  .then((c) => show(c))
  .catch(report);
```

|||

```js await.js
try {
  const u = await getUser(7);
  const c = await getCart(u);
  show(c);
} catch (e) { report(e); }
```

---
^ The slow mistake
# One after the other, for no reason

```js slow.js {2-4}
// 300 ms + 300 ms + 300 ms
const user = await getUser();
const news = await getNews();
const mail = await getMail();
```

```js fast.js {2}
// 300 ms
const [user, news, mail] = await Promise.all([getUser(), getNews(), getMail()]);
```

---
^ Waiting for many
# Pick the right word

| You want | Use |
|---|---|
| All of them, or none | Promise.all |
| All, and I sort out the failures | Promise.allSettled |
| The first that works | Promise.any |
| The first that ends, good or bad | Promise.race |

---
^ Two traps
# Where the waiting gets lost

:::cards style=accent cols=2
- repeat | forEach doesn't wait | Use for…of, or map with Promise.all
- ghost | A forgotten await | It looks fine, and fails when nobody listens
:::

> [!TIP] The lint rule no-floating-promises finds the second one for you.

---
^ Don't wait forever
# Give it five seconds

```js timeout.js {2}
const res = await fetch("/api/news", {
  signal: AbortSignal.timeout(5000),
});
```

> [!NOTE] Then say something kind on the page. Five seconds are long.
