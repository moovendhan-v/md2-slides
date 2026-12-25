<!-- layout: custom:address-bar-page -->
^ api.example.com
# An API people can guess
If they know one address, they should be able to guess the next.

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/orders/42/items
# Addresses are things, not actions
:::cards
- x | /getOrder?id=42 | The verb is already in the method
- check | /orders/42 | One thing
- x | /order/list | Sometimes one, sometimes many
- check | /orders | Always the plural
- check | /orders/42/items | What belongs to it. Stop at two levels
:::

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/orders
# The method says what happens
:::cards
- download-simple | GET | Look. Changes nothing, ever
- plus | POST | Make a new one. Twice means two
- pencil-simple | PATCH | Change some fields
- arrows-clockwise | PUT | Replace it all. Twice is the same as once
- trash | DELETE | Take it away. Twice is fine too
:::

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/orders → 201
# Few status codes, always the same
:::cards
- check | 200, 201, 204 | Here it is. Made it. Done, nothing to say
- pencil-simple | 400, 422 | I don't understand it. I do, but it's not allowed
- x | 401, 403 | Who are you? I know you, and no
- magnifying-glass | 404, 409 | Not here. It clashes with something
- warning | 429, 503 | Too fast. Not now. Both say when to try again
:::

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/orders → 422
# An error that helps
One shape for all errors. There is a standard for it: RFC 9457.
```json
{
  "type": "/errors/out-of-stock",
  "title": "Not enough in stock",
  "status": 422,
  "detail": "5 asked, 2 left",
  "available": 2
}
```
:::cards
- check | type | For the program. Never changes
- check | detail | For the person who reads the log
- check | your own fields | What they need to fix it
:::

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/orders?status=open&sort=-created
# Lists grow. Plan for it on day one
```json
{
  "data": [
    { "id": "ord_42", "total": 1999 }
  ],
  "next": "b3JkXzQy"
}
```
:::cards
- check | Never a bare [ ] | You can't add “next” later
- check | A limit from the start | 50, and 200 at most
- check | Money in cents | 1999, not 19.99
:::

---
<!-- layout: custom:address-bar-page -->
^ api.example.com/changelog
# What may change on a Monday?
:::cards
- check | A new field | Tell them to ignore what they don't know
- check | A new, optional setting | The default stays as it was
- x | A new name | Send both for a year
- x | Text where a number was | Even if the text is “42”
- x | A new required field | That is a new version
:::
