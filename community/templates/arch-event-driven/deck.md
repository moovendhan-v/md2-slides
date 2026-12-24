<!-- layout: center -->
^ Events
# Services that don't wait for each other
Everything important is an event
---
## Who sends and who listens
```arch
Orders [go] -> Kafka: order.placed
Payments [java] -> Kafka: payment.taken
Stock [python] <-> Kafka
Kafka | event bus
Kafka -> Email [resend]: receipts
Kafka -> Snowflake: all events
Kafka -> Search [elasticsearch]: stock changes
```
---
## When a message fails
```arch
Kafka => Consumer: read
Consumer => PostgreSQL: save
Consumer -> Retry topic [queue]: 3 times
Retry topic -> Consumer: after 1 min
Retry topic --> Failed messages [warning]: give up
Failed messages --> PagerDuty: page
```
---
## Rules we keep
- Events say what happened, never what to do
- Every consumer can read the same event twice
- Fields are added, never renamed
- An event has one owner, written in the schema
