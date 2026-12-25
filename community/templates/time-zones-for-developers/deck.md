<!-- layout: center; titleSize: 7 -->
^ It is always time
# What time is “tomorrow at 9”?
It depends on where you are, and on who you ask

---
<!-- layout: custom:departure-board -->
^ the same moment, everywhere
# Right now it is…
:::cards
- mountains | Los Angeles | 04:00
- buildings | London | 12:00
- coffee | Berlin | 13:00
- sun | Chennai | 17:30
- snowflake | Kathmandu | 17:45
- moon | Tokyo | 21:00
:::

---
^ Not only whole hours
# Things people believe about time

| We believe | But |
|---|---|
| Zones differ by whole hours | India is 5:30 ahead, Nepal 5:45 |
| Every day has 24 hours | Some have 23, some 25 |
| A country has one zone | Many have several |
| The rules stay the same | They change, sometimes at short notice |

---
^ A real night
# The hour that never was

:::timeline style=h
- 01:59 | Everything is normal
- 03:00 | One minute later
- 07:00 | “Why did the 02:30 job not run?”
:::

In Berlin this happens on the last Sunday of March.

---
^ Two kinds of time
# Ask which one you have

:::cards style=accent cols=2
- check-circle | It has happened | A payment, a login. Store the moment in UTC
- calendar | It will happen | “9:00 in Berlin.” Store the time and the place
:::

> [!TIP] If the rules change, 9:00 in Berlin must stay 9:00 in Berlin.

---
^ In the code
# Store it plain, show it local

```js show.js {1|3-6}
const paid = "2026-06-14T07:00:00Z";

new Intl.DateTimeFormat("de-DE", {
  timeStyle: "short",
  timeZone: "Europe/Berlin",
}).format(new Date(paid)); // 09:00
```

---
^ Four rules
# Pin this next to the clock

:::list style=number
- Past: UTC. Future: local time and place
- Save “Europe/Berlin”, not “+01:00”
- Never add 24 hours to get tomorrow
- Test with the last Sunday in March
:::
