<!-- layout: custom:repo-front-page -->
^ Day one
# The house tour
You don't need to know every room. Only where the light switches are.
:::cards
- folder-open | app/ | What people see
- folder-open | core/ | The rules. No framework here
- folder-open | jobs/ | Things that happen later
- folder-dashed | legacy/ | Look, don't touch. Yet
- flask | test/ | The best documentation we have
:::

---
<!-- layout: custom:request-journey -->
^ POST /orders
# Follow one order through the house
Set a breakpoint at each stop. This is the best hour of your week.
:::cards
- browser | app/page | The button
- plug | app/api | Checks the form
- scales | core/order | Decides
- database | core/store | Remembers
- envelope | jobs/mail | Says thank you
:::

---
<!-- layout: custom:code-with-notes -->
^ core/order.ts
# The most important file
```ts
export function place(cart: Cart): Order {
  if (cart.items.length === 0)      // (1)
    throw new EmptyCart();

  const total = price(cart);        // (2)
  return {
    id: newId(),
    total,
    state: "placed",                // (3)
  };
}
```
:::cards
- Rules come first | Everything that can go wrong, on top
- No database here | So a test needs no setup
- States are words | Search for them: you find everything
:::

---
^ Odd corners
# Things that look wrong, and why

:::cards style=iconLeft cols=2
- question | Two date libraries | One is leaving. Use the short one
- question | Money is a whole number | Cents. Never 0.1 + 0.2
- question | A file called “temp” | From 2019. It runs the invoices
- question | Tests need no internet | On purpose. Please keep it so
:::

---
^ Your first change
# From zero to live, today

:::terminal zsh
$ git switch -c hello-from-me
$ npm test
$ git push
:::

:::flow style=steps
- pencil | Change one word | on the about page
- eye | Ask for a look | anyone may
- rocket-launch | It goes live | about ten minutes
:::
