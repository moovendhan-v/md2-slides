<!-- layout: center; titleSize: 6.5 -->
^ Imagine the database is on the internet
# What do they know now?
Four ways to store a password, from bad to good

---
^ Attempt 1
# Just write it down

| Name | Password |
|---|---|
| ana | sunflower7 |
| tom | sunflower7 |
| mia | correct horse battery |

> [!DANGER] Everything is lost, and people use the same one for their mail.

---
^ Attempt 2
# Turn it into something unreadable

| Name | SHA-256 |
|---|---|
| ana | 5f2c…91 |
| tom | 5f2c…91 |
| mia | c07a…e4 |

> [!WARNING] Ana and Tom have the same. And a graphics card tries billions a second.

---
^ Attempt 3
# Add a little salt

:::flow style=pipeline
- key | sunflower7 | what Ana typed
- sparkle | + x9Qf | random, only for Ana
- lock | b81e…07 | different from Tom's
:::

Now each one has to be broken alone. But it is still far too fast.

---
^ Attempt 4
# Make it slow, on purpose

```js register.js {3-5}
import argon2 from "argon2";

const hash = await argon2.hash(password, {
  type: argon2.argon2id,
});
// $argon2id$v=19$m=65536,t=3,p=4$…
```

> [!SUCCESS] You wait for a moment. Someone with a billion guesses waits for years.

---
^ When they sign in
# You never need the password itself

```js login.js {1}
const ok = await argon2.verify(user.hash, password);

if (!ok) return reply(401, "Name or password is wrong");
```

Say it the same way for an unknown name. Otherwise you tell people who has an account.

---
<!-- layout: custom:traffic-light -->
^ To take home
# What to say in the review
:::cards
- Let someone else do it | Passkeys, or a login service your company trusts.
- Argon2id, scrypt or bcrypt | Good, from a known library, with its own salt.
- “I wrote a small function” | No. However clever it is.
:::
