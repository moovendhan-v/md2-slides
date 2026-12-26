^ JSON Web Tokens
# Seven mistakes we keep finding
Bring your own code, and count along

---
^ First, what it is
# A letter with a seal, not in a safe

:::cards style=accent cols=3
- tag | Header | How it was sealed
- envelope-open | Payload | Who, until when. Everybody can read it
- seal-check | Signature | Proves that nobody changed it
:::

---
^ Mistake 1
# Reading is not checking

```ts auth.ts {2|5}
// Anybody can write such a token
const user = jwt.decode(token);

// This one looks at the signature
const user = jwt.verify(token, publicKey, { algorithms: ["RS256"] });
```

---
^ Mistakes 2 to 4
# What is missing in the check

:::cards style=numbered
- key | The algorithm | Say which one you accept. Don't let the token choose
- user | For whom | A token for the test system also opens production
- hourglass | Until when | No “exp”, and it is valid for ever
:::

---
^ Mistakes 5 and 6
# What doesn't belong inside

| Inside | Why not |
|---|---|
| Passwords, card numbers | It is only encoded. Anybody can read it |
| The list of all rights | Taken away today, but valid until the token ends |

---
^ Mistake 7
# “We'll just log them out”

:::flow style=steps
- sign-in | 9:00 | Token, valid for a day
- user-minus | 10:00 | Account closed
- warning | 17:00 | Token still works
:::

Nobody asks the server. So keep tokens short, about ten minutes, and check when you hand out the next one.

---
^ Put together
# One function, used everywhere

```ts auth.ts {3|4-5|6}
import { jwtVerify } from "jose";

const { payload } = await jwtVerify(token, keys, {
  algorithms: ["RS256"],
  issuer: "https://login.example.com",
  audience: "shop-api",
  requiredClaims: ["exp", "sub"],
});
```

---
^ And do we need one at all?
# A plain session is often enough

:::cards style=outline cols=2
- cookie | One website, one server | A random ID in a secure cookie. You can delete it at any time
- share-network | Many services | They check a token without asking anybody
:::
