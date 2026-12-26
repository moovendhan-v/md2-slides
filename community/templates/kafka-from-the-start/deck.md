^ Kafka from the start
# A notebook that nobody tears pages out of
You write at the end. Everybody reads at their own speed

---
^ Not a queue
# What happens to a message after it is read?

:::cards style=iconLeft cols=2
- tray | In a queue | It is handed to one reader, and then it is gone
- notebook | In Kafka | It stays until its time is over. Others can read it too
:::

---
^ The words
# Five words, and you can follow any talk

| Word | In the notebook |
|---|---|
| Topic | One notebook, such as “orders” |
| Partition | One of its volumes. Each has its own order |
| Offset | The line number in that volume |
| Producer | Who writes |
| Consumer group | A team that shares the reading |

---
^ The one decision that matters
# The key decides the order

```ts producer.ts {4}
await producer.send({
  topic: "orders",
  messages: [
    { key: order.customerId, value: JSON.stringify(order) },
  ],
});
```

The same key lands in the same partition, and only there is the order kept.

---
^ Three partitions: a fourth reader would only wait
# One partition, one reader per group

```mermaid
flowchart LR
  P0[Partition 0] --> A[Mail 1]
  P1[Partition 1] --> A
  P2[Partition 2] --> B[Mail 2]
  P0 --> C[Reports]
  P1 --> C
  P2 --> C
```

---
^ It will come twice
# Write readers that don't mind

```ts consumer.ts {2-3}
async function onPaid(event) {
  const fresh = await db.markSeen(event.id);
  if (!fresh) return;
  await sendReceipt(event);
}
```

The usual setting delivers at least once. After a crash, the last few messages come again.

---
^ What to watch
# Lag: how far behind is the reader?

:::chart style=line
- 12:00 | 40
- 12:10 | 55
- 12:20 | 900
- 12:30 | 2400
- 12:40 | 700
- 12:50 | 60
:::

A bump is fine. A line that only goes up means that the reader will never catch up.

---
^ Be honest
# Do we need it?

:::cards style=outline cols=2
- check | Yes | Several teams read the same events, or you want to read them again later
- x | Not yet | One app sends mails in the background. A table with jobs does that
:::
