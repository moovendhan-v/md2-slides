^ It happens to good people
# There is a key in the repo
And it has been public for four minutes

---
^ Right now
# In this order

:::flow style=steps
- key | Replace it | Make a new key, end the old one
- magnifying-glass | Look | Was the old one used?
- megaphone | Tell | Team and security, right away
- broom | Clean up | The code, then the history
:::

---
^ The common mistake
# “I deleted it and pushed again”

:::terminal zsh
$ git log -S "sk_live_" --oneline
8c1f0aa remove key
4be20d7 add checkout
$ git show 4be20d7:config.js
export const key = "sk_live_…";
:::

> [!DANGER] It is still in the history, in every fork, and with every bot that was watching. Only a new key helps.

---
^ Look closely
# Was it used?

| Where | What to look for |
|---|---|
| The provider's log | Requests from places you don't know |
| The bill | A sudden jump |
| Accounts | New users, new keys, new servers |
| Your data | Large exports |

---
^ Where they belong
# Not in the code, not in the chat

:::cards style=numbered cols=3
- laptop | On your computer | A .env file that Git ignores. Test keys only
- git-branch | In the build | Secrets of the repository, or short-lived tokens
- cloud | On the server | A secret manager, or the platform's settings
:::

---
^ Stop the next one
# Check before it leaves

```yaml .pre-commit-config.yaml {2-4}
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```

Also switch on push protection in the settings of the repository. It stops known kinds of keys at the door.

---
^ Make it matter less
# A small key opens a small door

:::list style=check
- One key for each app, not one for all
- Only the rights it needs. Reading is often enough
- It ends by itself after 90 days
- We have practised changing it
:::

---
<!-- layout: center -->
^ And please
# Say it at once
Nobody is blamed for a leaked key. Only silence makes it expensive
