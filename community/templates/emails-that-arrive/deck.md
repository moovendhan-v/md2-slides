^ Email for developers
# “I didn't get the mail”
Why it happens, and what to do about it

---
^ Look at it from the other side
# Anybody can write your name on an envelope

:::cards style=accent cols=3
- list-checks | SPF | Which servers may send for us
- pen-nib | DKIM | Our signature on each mail
- shield-check | DMARC | What to do if both don't fit
:::

---
^ It's all in the DNS
# Three entries

```dns example.com {1|2|3}
example.com.                 TXT "v=spf1 include:_spf.mailer.example ~all"
s1._domainkey.example.com.   TXT "v=DKIM1; k=rsa; p=MIIBIjANBg…"
_dmarc.example.com.          TXT "v=DMARC1; p=none; rua=mailto:dmarc@example.com"
```

> [!WARNING] Only one SPF entry for each domain. With two of them, neither counts.

---
^ Don't block yourself
# First look, then be strict

:::flow style=steps
- eye | p=none | Read the reports for some weeks
- magnifying-glass | Find them all | Shop, newsletter, invoices
- tray | p=quarantine | Fakes go to spam
- shield-check | p=reject | Fakes are refused
:::

---
^ Check it
# Send one to yourself, and look at the source

:::terminal header
Authentication-Results: mx.example.net;
  spf=pass  smtp.mailfrom=bounce.example.com
  dkim=pass header.d=example.com
  dmarc=pass (p=QUARANTINE) header.from=example.com
:::

Three times “pass” is what you want to see.

---
^ Two kinds of mail
# Keep them apart

| | Password reset | Newsletter |
|---|---|---|
| Sent from | mail.example.com | news.example.com |
| Must arrive | Within seconds | Today |
| Unsubscribe link | No | Yes, with one click |
| If people complain | Rare | Hurts only this domain |

---
^ After “sent”
# Listen to what comes back

:::cards style=iconLeft cols=2
- x-circle | The address doesn't exist | Never write to it again
- hourglass | Mailbox full | Try later, then give up
- flag | “This is spam” | Take them off the list at once
- check | Accepted | It arrived there, but maybe in the spam folder
:::

---
^ In the app
# Help people who are waiting

:::list style=check
- “Sent to a••@example.com. Look in spam, too”
- A button to send it again, after 30 seconds
- The subject says what it is, without tricks
- Support can see what happened to a mail
:::
