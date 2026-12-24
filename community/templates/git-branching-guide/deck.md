<!-- layout: center -->
^ Team agreement
# How we use Git
Short branches, one main line
---
## The picture
```mermaid
gitGraph
  commit id: "Setup"
  commit id: "Login"
  branch add-search
  commit id: "Search box"
  commit id: "Filters"
  checkout main
  merge add-search
  branch fix-login
  commit id: "Fix loop"
  checkout main
  merge fix-login tag: "v1.4"
```
---
## Four rules
:::cards style=iconLeft cols=2
- git-branch | Branch from main | Always from the latest commit
- clock | Merge within two days | Longer means split it
- check-circle | Green or no merge | Tests decide, not hope
- tag | Release from a tag | Any commit on main can ship
:::
---
## Commit messages that help later
### Hard to use
```text log
fix
wip
more changes
final final
```
|||
### Easy to use
```text log
Reject empty search terms
Cache results for 60 seconds
Fix login loop on Safari
```
---
## When things go wrong
:::terminal rescue
$ git reflog
9f1c2ab HEAD@{0}: reset: moving to HEAD~3
51be07d HEAD@{1}: commit: Add search filters
$ git switch -c rescue 51be07d
Switched to a new branch 'rescue'
:::
