<!-- layout: custom:film-poster -->
^ Based on a true outage
# The missing orders
Closed on Tuesday. Told so it doesn't happen twice.
:::cards
- starring | The payment queue
- with | One very full disk
- solved by | The night shift
:::

---
<!-- cols: 55 45 -->
^ The scene
# For 41 minutes, no order arrived

People paid, saw a thank-you page, and we never heard of it.

:::timeline style=v
- 21:04 | The last normal order
- 21:09 | A customer calls to ask
- 21:20 | We see it is everyone
- 21:45 | Orders come in again
:::

|||

:::stats style=big
- 312 | orders found again
- 0 | orders lost for good
:::

---
<!-- layout: custom:evidence-board -->
^ Case 27
# What we know
:::cards
- hard-drives | A full disk | The queue stopped writing at 21:04, exactly.
- bell-slash | A silent alarm | It rang in a channel that nobody reads anymore.
- file-text | A growing log | It grew ten times faster since Friday's release.
- phone | A caller | Told us before our own tools did.
- wrench | A tiny change | One word: the log level went from “warn” to “debug”.
- check-circle | An alibi | The database was fine all evening.
:::

---
<!-- layout: custom:chat-thread -->
^ The interview
# Nobody did anything wrong
That is what makes it worth telling.
:::cards
- Night shift, 21:12 | Is it me, or is it very quiet tonight?
- Support, 21:13 | Someone just called. They paid and got nothing.
- Night shift, 21:16 | Disk is at 100%. How long has that been?
- Support, 21:17 | I'll tell people their money is safe. Is it?
- Night shift, 21:18 | It is. Every payment has a copy.
:::

---
^ The culprit
# Five whys, one word

:::flow style=steps
- x-circle | Orders stop | why?
- hard-drives | Disk is full | why?
- file-text | Logs grow | why?
- text-aa | Debug is on | why?
- eye-slash | Nobody could see it | that one we fix
:::

> [!TIP] The release was fine. The missing piece was a warning before the disk was full.

---
^ Case closed
# Three locks on that door

:::cards style=numbered cols=3
- bell | Warn at 70% | To the phone of whoever is on duty
- broom | Old logs leave | After seven days, by themselves
- magnifying-glass | Debug is loud | A release with it on needs a second yes
:::

Note: End with thanks to the night shift, by name.
