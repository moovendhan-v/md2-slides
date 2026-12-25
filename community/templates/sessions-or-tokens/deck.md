<!-- layout: center; titleSize: 7 -->
^ Signing in, explained
# “Hello, it's me again”
How a server knows you after the first time

---
^ The problem
# Every request arrives as a stranger

:::flow style=pipeline
- user | You sign in | name and password
- check-circle | Server checks | yes, it is you
- question | Next click | …who are you?
:::

---
<!-- cols: 50 50 -->
^ Two answers
# A cloakroom ticket, or a passport

### Session
You get a number. The coat stays with them. To check it, they look it up.

> [!NOTE] Lose trust in someone? Take the coat off the hook.

|||

### Signed token
You carry everything yourself, with a stamp. Nobody has to look it up.

> [!NOTE] Lose trust in someone? The stamp is good until it ends.

---
^ Side by side
# Which one, when?

| | Session | Signed token |
|---|---|---|
| Sign out everywhere, now | Easy | Hard |
| Many separate services | One shared list | Each checks alone |
| Size of each request | Tiny | Bigger |
| Good first choice for a website | Yes | Rarely needed |

---
<!-- layout: custom:pattern-dissected -->
^ Set-Cookie
# The cookie that keeps it safe
Four small words do most of the work.
:::cards
- id=8f3…; | The ticket number
- HttpOnly; | Scripts can't read it
- Secure; | Only over HTTPS
- SameSite=Lax | Not sent from other sites' forms
:::

---
^ Please don't
# Three places a token should not be

:::cards style=accent cols=3
- browser | Local storage | Any script on the page can read it
- link | In the address | It ends up in logs and history
- git-branch | In the code | It stays in Git, even when deleted
:::

---
<!-- layout: center -->
^ In short
# Start with a session in a cookie
Change it on the day you can say why
