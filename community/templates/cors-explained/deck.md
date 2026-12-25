<!-- layout: custom:status-code -->
^ CORS error
# No!
Your code is fine. A guard did its job, and nobody told him about you.
:::cards
- Not your bug | The browser stops your page from reading the answer
- Not theirs either | The server only has to say that you are welcome
:::

---
^ What it protects
# You are signed in to your bank

:::flow style=pipeline
- browser | A strange page | open in another tab
- bank | Asks your bank | with your cookies?
- prohibit | May not read it | thanks to the browser
:::

Without this rule, every page could read what only you may see.

---
^ Two questions people ask
# “But it works in…”

:::cards style=outline cols=2
- terminal-window | …the terminal | There is no other tab to protect. curl doesn't check
- desktop | …my own computer | Another port is another origin: 3000 is not 8000
:::

---
<!-- layout: custom:pattern-dissected -->
^ Same origin?
# All three pieces must be the same
Change one, and for the browser it is another place.
:::cards
- https:// | How
- shop.example | Where
- :443 | Which door
:::

---
^ The fix
# The server says who is welcome

```js server.js {4}
app.use((req, res, next) => {
  res.setHeader("Vary", "Origin");
  if (req.headers.origin === "https://shop.example") {
    res.setHeader("Access-Control-Allow-Origin", "https://shop.example");
  }
  next();
});
```

---
^ The extra request
# Who sent this OPTIONS?

The browser did. Before a request that could change something, it asks if that is allowed.

:::list style=dot
- It comes before PUT, DELETE and JSON posts
- Answer it with the methods and headers you allow
- `Access-Control-Max-Age` lets it remember the answer
:::

---
<!-- layout: custom:traffic-light -->
^ In the review
# What to say about a CORS change
:::cards
- One named site | Exactly who needs it, written down in the settings.
- A star | Fine for public data that needs no sign-in.
- “Allow whoever asks”, with cookies | Now the guard is asleep, and everybody may read.
:::
