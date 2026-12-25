<!-- layout: center; titleSize: 7 -->
^ Seeing in the dark
# “Something is slow”
Three tools that turn this sentence into an answer

---
^ One question each
# Don't ask a log how many

:::cards style=grid cols=3
- chart-line | Metrics | How much, and since when? Cheap, for everything
- path | Traces | Where did the time go? One request, step by step
- file-text | Logs | What exactly happened? The words, at one moment
:::

---
^ 20:05, metrics
# Something changed at 19:40

:::chart style=line
- 19:20 | 210
- 19:30 | 220
- 19:40 | 640
- 19:50 | 910
- 20:00 | 930
:::

Milliseconds for the slowest one in twenty.

---
^ 20:09, one trace
# Now we see where

:::chart style=bar
- check user | 35
- load prices | 610
- load stock | 30
- draw page | 25
- send answer | 45
:::

Milliseconds for each step of one slow request.

---
^ 20:12, logs
# And now we see why

:::terminal prices, 19:40:02
INFO  config loaded, cache_size=0
WARN  cache miss sku=4411
WARN  cache miss sku=4411
WARN  cache miss sku=4411
:::

> [!SUCCESS] Seven minutes from “slow” to “the cache is switched off”.

---
^ How to write a log
# For someone tired, at night

| Instead of | Write |
|---|---|
| Error! | Payment refused, order=812, reason=card expired |
| here 2 | Remove it before you commit |
| User logged in: (all data) | Login ok, user=77 |

---
^ Start small
# This week, not this year

:::list style=check
- One number for each service: how slow, how many errors
- One id that travels with the request
- One alarm that somebody will really answer
- No passwords and no personal data in the logs
:::
