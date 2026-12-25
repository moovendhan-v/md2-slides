<!-- layout: center; titleSize: 9 -->
^ Three numbers and a promise
# 4.12.3
What does it tell you before you install it?

---
<!-- layout: custom:pattern-dissected -->
^ Read it from the left
# Which number moved?
When one goes up, all numbers to its right start at zero again.
:::cards
- 4. | Major: your code may break
- 12. | Minor: something new, nothing lost
- 3 | Patch: only a fix
:::

---
^ Quiz
# What would you raise?

| We changed | It is |
|---|---|
| A typo in an error text | Patch |
| A new, optional setting | Minor |
| The default is now “on” | Major |
| Node 18 no longer works | Major |
| It is twice as fast | Patch |

---
^ In your package file
# What may the next install bring?

:::stats style=boxed
- ^4.12.3 | this or newer, below 5.0.0
- ~4.12.3 | this or newer, below 4.13.0
- 4.12.3 | only this one
:::

> [!NOTE] Below 1.0.0 the rules are stricter: ^0.4.2 stays below 0.5.0.

---
^ It broke anyway
# “But it was only a patch”

Somebody, somewhere, depends on everything you do. Even on the bug.

:::flow style=pipeline
- bug | You fix a bug | 4.12.4
- users | They had built on it | for two years
- warning | It breaks | and both are right
:::

---
^ So that it doesn't surprise you
# Three habits

:::cards style=numbered cols=3
- lock | Commit the lock file | Everybody gets the same
- robot | Small updates, often | One at a time, with tests
- file-text | Read the changelog | At least for the first number
:::

---
^ If you publish
# Be kind with the first number

:::list style=check
- Say it one version early: “this will go away”
- Show the old line and the new line
- Break several things at once, not one each month
- Never change a version that is already out
:::
