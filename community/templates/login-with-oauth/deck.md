<!-- layout: center; titleSize: 7 -->
^ One click, two trips
# “Sign in with…”
And why the app never sees your password

---
^ The idea
# You get a key card, not the house key

:::cards style=accent cols=3
- identification-card | At the desk | You show who you are. Only there
- key | A key card | Opens your room, until Sunday
- prohibit | Not the safe | And they can switch it off
:::

The app gets the card. Your password stays at the desk.

---
^ Who is who
# Four roles, four plain names

| In the documents | In plain words |
|---|---|
| Resource owner | You |
| Client | The app you want to use |
| Authorization server | The desk that knows you |
| Resource server | The door that reads the card |

---
^ The dance
# Two trips, not one

:::flow style=steps
- cursor-click | You click | the app sends you to the desk
- password | You sign in | there, not in the app
- ticket | A short code | comes back in the address
- arrows-left-right | App and desk | swap code for token
- check-circle | Done | the app may read your name
:::

---
^ Why the extra step?
# Addresses are not private

They end up in the history and in log files. So only a code travels there. It works once, and only for a minute.

```http exchange.http {3-4}
POST /token

grant_type=authorization_code&code=SplxlO…
&code_verifier=dBjftJeZ4CVP…
```

---
^ What to check
# Four small things that matter

:::list style=check
- `state`: is this the answer to my question?
- PKCE: only the app that asked can use the code
- The return address is compared letter by letter
- Tokens stay on the server, not in browser storage
:::

---
<!-- layout: custom:traffic-light -->
^ In the review
# How much may the app do?
:::cards
- Read your name and mail | Enough to sign you in.
- Read your files | Only when you open that feature, and say why.
- “Everything, forever” | Would you give a hotel the key to your house?
:::
