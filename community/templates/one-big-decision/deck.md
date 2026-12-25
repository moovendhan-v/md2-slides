<!-- layout: center; titleSize: 6 -->
^ Decision 14 · open until Friday
# Where do our background jobs run?
Thirty minutes. We leave with one answer

---
<!-- cols: 60 40 -->
^ Context
# What is true today

:::list style=dot
- Jobs run inside the web server
- A big import makes the site slow
- Two people know how it works
- We send about 4,000 jobs a day
:::

|||

:::stats style=boxed
- 4k | jobs a day
- 2 | people who know
:::

---
^ Options
# Three ways, one table

| | Same server | Own worker | Bought service |
|---|---|---|---|
| Work for us | None | Two weeks | Three days |
| Site stays fast | No | Yes | Yes |
| We can debug it | Yes | Yes | Partly |
| Easy to undo | – | Yes | Hard |

---
^ The proposal
# One worker, next to the server

```arch
direction: right
Browser => Web server: click
Web server => PostgreSQL: adds a job
Worker [gear] => PostgreSQL: takes a job
```

---
^ The price
# What we give up, said out loud

:::cards style=accent cols=3
- wrench | One more thing to run | It needs its own alarm
- clock | Two weeks | The export feature waits
- arrows-left-right | Two releases | Old and new must get along
:::

---
<!-- layout: center -->
^ Decided
# We build our own worker
Look at it again when we pass 100,000 jobs a day, or in one year
