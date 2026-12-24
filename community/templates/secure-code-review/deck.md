<!-- layout: center -->
^ Security training
# Five bugs to catch in every review
With the fix for each
---
## 1. Queries built from text
```js search.js {2}
// before: the input becomes part of the query
db.query("SELECT * FROM users WHERE email = '" + email + "'");
```
```js search.js {2}
// after: the database keeps data and query apart
db.query("SELECT * FROM users WHERE email = $1", [email]);
```
---
## 2. Missing ownership check
```js invoice.js {2|3-4}
app.get("/invoices/:id", auth, async (req, res) => {
  const invoice = await Invoice.find(req.params.id);
  // logged in is not the same as allowed
  if (invoice.ownerId !== req.user.id) return res.sendStatus(404);
  res.json(invoice);
});
```
---
## 3 to 5, in one table
| Smell | Risk | Ask for |
|---|---|---|
| innerHTML = comment | Script injection | Text nodes or a sanitizer |
| A key in the code | Leaked for ever in Git history | A secret store, and a new key |
| fetch(userUrl) on the server | Reaches internal services | An allow list of hosts |
---
## Questions to ask in a review
- [ ] Where does this value come from?
- [ ] Who else could call this?
- [ ] What gets logged when it fails?
- [ ] What happens with a million rows?
---
<!-- layout: statement -->
^ Remember
# Every input is hostile until checked
