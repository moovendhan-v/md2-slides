<!-- layout: center; titleSize: 8; bg: #ea580c; color: #fff7ed; accent: #ffedd5 -->
^ Don't panic
# Undo, in Git
Almost nothing is lost. Here is how to get it back

---
^ First question
# Has anyone else seen it?

| | Only on my computer | Already shared |
|---|---|---|
| What you may do | Change history | Add to history |
| The command | git reset | git revert |
| What others notice | Nothing | One more commit |

---
^ “I changed a file and regret it”
# Not committed yet

:::terminal zsh
$ git restore notes.md
$ git restore --staged notes.md
:::

> [!WARNING] The first one throws your changes away. The second only takes the file out of the next commit.

---
^ “I wrote the wrong message”
# The last commit, on your computer only

:::terminal zsh
$ git commit --amend -m "Fix the date in invoices"
:::

:::terminal zsh
$ git reset --soft HEAD~1
:::

The second takes the commit apart, and keeps all your changes.

---
^ “It is on main, and it is broken”
# Shared already: add the opposite

:::terminal zsh
$ git revert 4f2a91c
$ git push
:::

> [!TIP] Everybody can see what happened, and nobody has to repair their copy.

---
<!-- layout: custom:boot-sequence -->
^ git reflog
# “I deleted my work!”
git switch -c rescue 9c1e0d2
:::cards
- check | 1b7a3f0 | reset: moving to HEAD~3
- check | 9c1e0d2 | commit: the work you miss
- check | 77d0e4b | commit: before lunch
- clock | keep calm | Git remembers for weeks
:::

---
<!-- layout: center -->
^ The one rule
# Never rewrite what you have shared
Everything else can be undone
