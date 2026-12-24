<!-- layout: center -->
^ Bring your laptop
# Build a URL shortener in 90 minutes
No experience with servers needed
---
## First, make sure this works
:::terminal setup
$ node --version
v22.4.0
$ git clone https://example.com/workshop.git
$ cd workshop && npm install && npm start
Listening on http://localhost:3000
:::
> [!TIP] Red text on your screen? Raise your hand now, not in 30 minutes.
---
## How we work
:::flow style=cycle
- ear | I explain, 5 min
- code | You build, 15 min
- hand-palm | We compare, 5 min
:::
---
## Exercise 1: Save a link
```js server.js {4}
const links = new Map();

app.post("/links", (req, res) => {
  // TODO: create a short code, store the url, send the code back
});
```
**15 minutes.** Done early? Refuse things that are not a URL.
---
## Exercise 1: One solution
```js server.js {4-6}
const links = new Map();

app.post("/links", (req, res) => {
  const code = Math.random().toString(36).slice(2, 8);
  links.set(code, req.body.url);
  res.status(201).json({ code });
});
```
---
## Exercise 2: Send people on
- [ ] Answer `GET /:code`
- [ ] Redirect to the stored address
- [ ] Unknown code: show a friendly 404
- [ ] Bonus: count the clicks
---
<!-- layout: center -->
^ You did it
# Show it to the person next to you
Then deploy it at home and send me the link
