<!-- layout: center -->
^ Asynchronous systems
# Leave a message
Queues, topics and what can go wrong
---
## Call or message?
### Call directly when
- The user waits for the answer
- It takes milliseconds
|||
### Send a message when
- The work can happen later
- Several systems care
- The receiver may be down
---
## One queue, one topic
```mermaid
flowchart LR
  O[Orders] --> Q[[Queue]]
  Q --> W1[Worker 1]
  Q --> W2[Worker 2]
  O --> T{{Topic}}
  T --> E[Email]
  T --> A[Analytics]
```
Workers share a queue. Every subscriber of a topic gets its own copy.
---
## Expect every message twice
```ts consumer.ts {2|3|5-6}
async function onPayment(msg: Message) {
  const isNew = await db.seen.insertIfAbsent(msg.id);
  if (!isNew) return msg.ack();

  await ship(msg.orderId);
  await msg.ack();
}
```
Note: Ask the room: what if ship() fails after the insert? The insert and the work belong in one transaction, or an outbox.
---
## When a message keeps failing
:::flow style=pipeline
- envelope | Try | Handle it
- arrow-clockwise | Retry | 1 s, 10 s, 100 s
- tray | Dead letter | Park it
- user | Human | Fix and replay
:::
---
## Watch these three numbers
:::cards cols=3
- stack | Queue depth | Growing means too few workers
- clock | Oldest message | What your users really feel
- tray | Dead letters | Should be zero, alert on one
:::
