<!-- layout: custom:status-code -->
^ Something went wrong
# Oops
You have read this many times. Has it ever helped you?
:::cards
- For the reader | What now? Is my work gone?
- For the developer | Which one of the 200 was it?
:::

---
^ The recipe
# Three parts, always in this order

:::cards style=numbered cols=3
- megaphone | What happened | In the words of the reader
- question | Why | If you know it, and it helps
- arrow-right | What to do now | One clear next step
:::

---
^ Before and after
# Same error, other day

| Before | After |
|---|---|
| Invalid input | The date is missing a year. Try 14.06.2026 |
| Error 413 | This picture is 18 MB. Up to 10 MB works |
| Request failed | You are offline. We saved your text here |
| Access denied | Only owners can delete. Ask Ana or Tom |

---
^ In the code
# Keep both readers in mind

```ts upload.ts {2-6}
if (file.size > MAX) {
  throw new UserError({
    code: "file-too-large",
    message: `This picture is ${mb(file.size)}. Up to ${mb(MAX)} works.`,
    help: "Make it smaller, or choose another one.",
  });
}
```

Note: The code is for you to search. The message is for them to read.

---
<!-- layout: custom:merge-conflict -->
^ Do both
# How much should we tell?
Tell people that it failed and what to do. Put the details in the log, with a number they can send us.
:::cards
- security/say-less | “Wrong password for ana@…” tells a stranger that Ana has an account here.
- support/say-more | “Something went wrong” means one more mail to us, and one more person who gives up.
:::

---
^ Before you merge
# Read it out loud to somebody

:::list style=check
- No blame: not “you entered a wrong…”
- No codes without words next to them
- No “please try again” when it can't work
- It says whether their work is safe
:::
