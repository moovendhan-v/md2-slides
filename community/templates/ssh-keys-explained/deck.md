<!-- layout: center; titleSize: 7 -->
^ Permission denied (publickey)
# A lock and a key
You can give the lock to everybody

---
^ The idea
# Two files that belong together

:::cards style=accent cols=2
- lock-open | id_ed25519.pub | The lock. Hang it on every server you like
- key | id_ed25519 | The key. It never leaves this computer
:::

> [!WARNING] If someone asks for the file without “.pub”, the answer is no.

---
^ Make one
# Ten seconds

:::terminal bash
$ ssh-keygen -t ed25519 -C "work laptop"
Enter passphrase: ********
Your public key has been saved in id_ed25519.pub
$ ssh-copy-id ana@server.example
Number of key(s) added: 1
:::

---
^ How it signs you in
# The key is never sent

:::flow style=pipeline
- hard-drives | Server | “sign this number”
- key | You | sign it with the key
- lock-open | Server | checks it with the lock
:::

So nobody on the way can copy it.

---
^ Make it comfortable
# Short names instead of long lines

```text ~/.ssh/config {1-4}
Host shop
  HostName server.example
  User ana
  IdentityFile ~/.ssh/id_ed25519
```

Now `ssh shop` is enough.

---
^ Good habits
# One key for each computer

:::list style=check
- With a passphrase. Your system can remember it
- Never in a repository, a chat or a mail
- `chmod 600`, or SSH won't use it
- Look once a year at which locks still hang around
:::

---
<!-- layout: custom:rubber-duck -->
^ The laptop is gone
# Stay calm, and do this
:::cards
- Take the lock off everywhere | Servers, and your Git website
- Make a new key | On the new computer. Don't copy the old one
- Tell somebody | Today, not after the weekend
:::
