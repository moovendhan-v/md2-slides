^ Next.js App Router
# Where does this component run?
One rule, one border and three errors you will meet

---
^ The rule
# It runs on the server, unless it must not

:::cards style=iconLeft cols=2
- hard-drives | Server component | Reads data, keeps secrets, sends finished HTML. Its code stays home
- cursor-click | Client component | Reacts to clicks and typing, keeps state, uses the browser
:::

---
^ Ask the component
# Does it need one of these?

| It uses | So it is |
|---|---|
| useState, useEffect | Client |
| onClick, onChange | Client |
| window, localStorage | Client |
| A database, a secret key | Server |
| Only props and text | Server |

---
^ Small islands
# Move the border down, not up

```tsx app/product/page.tsx {2-3|5-6}
export default async function Page({ params }) {
  const { id } = await params;
  const product = await db.product.find(id);
  return <article>
    <h1>{product.name}</h1>
    <LikeButton id={product.id} />
  </article>;
}
```

Only the button is sent as JavaScript.

---
^ The trick
# A client component can hold a server one

```tsx page.tsx {2-4}
// Tabs is a client component, Reviews reads the database
<Tabs>
  <Reviews productId={id} />
</Tabs>
```

> [!TIP] Hand it over as children. An import inside Tabs would pull Reviews into the browser.

---
^ You will see these
# Three errors, translated

:::cards style=numbered cols=3
- warning | “useState only works in a Client Component” | Write “use client” in the first line of that file
- package | “Functions cannot be passed directly…” | Props must survive the trip. Send data, or a server action
- arrows-left-right | “Hydration failed” | Server and browser drew different things. Often a date or a random number
:::

---
^ Keep it honest
# A line that guards your secrets

```ts lib/billing.ts {1}
import "server-only";

export const getInvoices = (user: string) =>
  billing.list(user, process.env.BILLING_KEY);
```

If a client component imports this file, the build fails. That is much better than finding the key in the browser.
