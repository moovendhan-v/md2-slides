<!-- layout: center; titleSize: 7 -->
^ It worked in March
# One of 1,000 changes
Ten questions are enough to find it

---
^ The trick
# Always ask in the middle

:::chart style=column
- start | 1000
- 1 | 500
- 2 | 250
- 3 | 125
- 4 | 63
- 5 | 32
- 6 | 16
:::

How many are still suspects after each question. After ten, there is one.

---
^ By hand
# Good or bad? That is all you say

:::terminal bash
$ git bisect start
$ git bisect bad
$ git bisect good v2.3
Bisecting: 500 revisions left to test after this
$ git bisect good
Bisecting: 250 revisions left to test after this
:::

---
^ While you get a coffee
# Let a script answer

```bash find-it.sh {3}
git bisect start HEAD v2.3

git bisect run npm test -- cart

git bisect reset
```

> [!TIP] 0 means good, 1 means bad, 125 means “skip, I can't tell”.

---
<!-- layout: custom:evidence-board -->
^ found after nine minutes
# Who did it?
Not a person. A change that looked harmless.
:::cards
- package | 3f9c2e1 | “Update date library”
- calendar-blank | 14 March | A Friday, 17:52
- code | Two lines | in a file nobody opens
- globe-hemisphere-west | The effect | Only in time zones west of us
:::

---
^ It only works if
# Your history can be tested

:::cards style=numbered cols=3
- package | Small commits | One idea, not a week
- check | Each one runs | No “fix it later” in between
- bug | A test that fails | Write it first, then search
:::

---
<!-- layout: center -->
^ Remember this one
# Don't read 1,000 changes
Ask ten good questions
