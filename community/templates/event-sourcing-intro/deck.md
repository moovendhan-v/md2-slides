<!-- layout: center -->
^ Architecture talk
# Your bank never stores just a balance
An introduction to event sourcing
---
## State forgets, events remember
### State
| Account | Balance |
|---|---|
| 1001 | €70 |

|||
### Events
:::timeline style=v
- 1 | Opened
- 2 | Deposited €100
- 3 | Withdrew €30
:::
---
## State is a sum of events
```ts account.ts {3-4|7}
function apply(balance: number, e: Event): number {
  switch (e.type) {
    case "deposited": return balance + e.amount;
    case "withdrew":  return balance - e.amount;
    default:          return balance;
  }
}
const balance = events.reduce(apply, 0);
```
---
## Many views of one truth
```mermaid
flowchart LR
  C[Command] --> S[(Event log)]
  S --> B[Balances]
  S --> M[Monthly report]
  S --> F[Fraud check]
```
A new report can start from the very first event.
---
## Is it worth it?
### Yes, if
- You must explain every change
- The past answers new questions
|||
### No, if
- It is a simple form over a table
- Nobody asks “why?”
- The team is new to all of this
