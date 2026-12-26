^ Serverless
# Why is the first call so slow?
Cold starts, measured and not guessed

---
^ What happens
# The first visitor waits for the kitchen to open

:::flow style=stack
- cloud | A small machine is found | not in your hands
- download-simple | Your code is fetched | smaller is faster
- play | The runtime starts | depends on the language
- package | Your imports and setup run | mostly your doing
- check | Your function runs | this is all a warm call does
:::

---
^ When
# It is not only the first call of the day

:::cards style=numbered
- moon | After a quiet time | The machine was given back
- rocket-launch | After a deploy | All of them are new
- users | In a rush | Each call at the same moment needs its own
:::

---
^ Measure it
# AWS writes it into the log

:::terminal CloudWatch
REPORT RequestId: 8f5e…
Duration: 41.20 ms   Billed Duration: 703 ms
Memory Size: 512 MB  Max Memory Used: 118 MB
Init Duration: 661.04 ms
:::

Only cold starts have an “Init Duration”. Count how many lines have it.

---
^ Most of the time is yours
# Do the heavy work once, and only if needed

```ts handler.ts {1|3|6}
import { S3Client } from "@aws-sdk/client-s3";

const s3 = new S3Client({});

export async function handler(event) {
  const pdf = event.pdf ? await import("./pdf.js") : null;
  return run(event, s3, pdf);
}
```

What is outside of the function is kept for the next call.

---
^ In this order
# From cheap to expensive

| What | Costs |
|---|---|
| Import less, bundle and minify | An afternoon |
| Load large parts only when needed | A few lines |
| More memory, which also gives more CPU | Try it. It can even be cheaper |
| Keep some machines warm | Money, every hour |

---
^ Before you do anything
# Does anybody notice?

:::cards style=outline cols=2
- user | A person is waiting | Look at the slowest one percent, and fix it
- queue | A queue is waiting | Leave it. Nobody sees half a second
:::

---
<!-- layout: statement -->
# Don't ping it every five minutes

One warm machine doesn't help the ten visitors who come at once.
