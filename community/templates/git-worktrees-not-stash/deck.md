^ Git worktrees
# Two branches open at the same time
No stash, no second clone, no lost afternoon

---
^ You know this one
# “Can you quickly look at a bug?”

:::timeline style=v
- 14:02 | You are in the middle of a feature
- 14:03 | Stash everything, switch the branch
- 14:05 | Install packages again, they differ
- 15:10 | Fixed. Switch back, install again
- 15:20 | Look for the right one of three stashes
:::

---
^ The idea
# One repository, several folders

```mermaid
flowchart TD
  R[(One .git with all history)] --> A[shop: feature/cart]
  R --> B[shop-fix: hotfix/login]
  R --> C[shop-review: a colleague's branch]
```

---
^ A new folder with a new branch
# The bug gets its own desk

:::terminal zsh
$ git worktree add ../shop-fix -b hotfix/login origin/main
Preparing worktree (new branch 'hotfix/login')
$ cd ../shop-fix
$ npm ci && code .
:::

Your feature stays as it is, with its files open and its server running.

---
^ All of it
# Four commands, then you know it

| I want to | Type |
|---|---|
| Open a branch in a new folder | git worktree add ../fix hotfix |
| See all folders | git worktree list |
| Remove a finished one | git worktree remove ../fix |
| Clean up after deleting by hand | git worktree prune |

---
^ When it pays off
# Good reasons for a second folder

:::cards style=iconLeft cols=2
- fire | An urgent fix | While your feature is half done
- eye | A review | Run the other branch and click through it
- hourglass | A long test run | Keep working while it goes on
- robot | A coding agent | It works in its folder, you work in yours
:::

---
^ Before you ask
# Three things that surprise people

:::cards style=numbered
- git-branch | One branch, one folder | Git refuses to open the same branch twice
- eye-slash | Nothing ignored comes along | Copy your .env file, and install the packages
- plugs | Ports collide | Start the second server on another port
:::

---
^ Compare
# Stash, clone or worktree?

| | Stash | Second clone | Worktree |
|---|---|---|---|
| Both open at once | No | Yes | Yes |
| Shares commits and branches | Yes | No | Yes |
| Easy to forget | Very | A little | Hardly |
