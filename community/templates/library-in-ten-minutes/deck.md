<!-- layout: custom:repo-front-page -->
^ v1.0
# your-queue
Do things later, in order, without a server.
```sh
npm install your-queue
```
:::cards
- folder | src/queue | Forty lines. The whole idea
- folder | src/store | Memory, file or browser
- flask | test | Every promise we make
- file-text | EXAMPLES.md | Copy from here
:::

---
<!-- cols: 50 50 -->
^ Why it exists
# You have written this before

```ts before.ts
const jobs = [];
let busy = false;

async function next() {
  if (busy) return;
  busy = true;
  // …and what if it fails?
}
```

|||

:::list style=check
- What if a job fails halfway?
- What if the page closes?
- What if two run at once?
- Who writes the tests for this?
:::

---
^ The smallest example
# Three lines, one promise

```ts after.ts {1|3|4|all}
const mails = queue({ store: "file", retries: 3 });

mails.add({ to: "ana", text: "Hello" });
mails.work(async (job) => send(job));
```

Note: Click through: create, add, work.

---
<!-- layout: custom:request-journey -->
^ mails.add(…)
# What happens to one job
A job is only gone when you said it worked.
:::cards
- plus | Added | Written down first
- clock | Waiting | In order, first come
- gear | Working | One at a time
- arrows-clockwise | Again | Up to three times
- check | Done | Now it is removed
:::

---
^ Be honest
# When not to use it

| You need | Use |
|---|---|
| Jobs on one machine | This library |
| Many machines at once | A real message queue |
| Every Monday at 9 | A scheduler |
| Work under a millisecond | Just call the function |

---
<!-- layout: custom:man-page -->
^ help this project
# contribute
Small changes are the best changes. We answer within a week, also when the answer is no.
```sh
npm test && git push
```
:::cards
- good first issue | Two hours, with somebody to ask
- docs | You are new: you see what we don't
- bug | A failing test is worth more than a fix
:::
