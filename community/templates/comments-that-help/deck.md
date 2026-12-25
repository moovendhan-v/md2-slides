<!-- layout: center; titleSize: 7 -->
^ // TODO: find a better title
# Who is this comment for?
Mostly for you, in eight months

---
^ Not this
# It says what I can already see

```js counter.js {1,4}
// add one to i
i = i + 1;

// loop over all users
for (const user of users) { … }
```

> [!NOTE] Code says what happens. A comment is for the why.

---
<!-- layout: custom:split-diff -->
^ often, a name is enough
# Write the comment into the code
Now it can't get old without somebody noticing.
:::cards
- let d; // days left | let daysLeft;
- if (a > 17) // adult | if (isAdult(person))
- wait(86400000) // a day | wait(ONE_DAY)
- f(x, true) // send mail | f(x, { sendMail: true })
:::

---
^ Yes, please
# Four that are worth their line

:::cards style=iconLeft cols=2
- question | Why | “Their API answers 200 for errors, too”
- warning | Careful | “Order matters: the tax comes last”
- link | Where from | “See the paper, page 4”
- prohibit | What failed | “Tried a cache here. It was slower”
:::

---
^ A real one
# This saved somebody a week

```js retry.js {1-3}
// Three tries, not five: the payment service blocks
// a customer for an hour after the fourth.
// Agreed with their support, June 2026.
const MAX_TRIES = 3;
```

---
^ They grow old
# A wrong comment is worse than none

:::timeline style=h
- March | “Only for Germany”
- June | Austria is added. Nobody reads the line above
- November | New colleague reads it, and believes it
:::

---
^ A small rule
# Before you write one, ask

:::list style=number
- Can I say it with a better name?
- Is it still true if someone changes the line below?
- Would I have wanted to know this today?
:::
