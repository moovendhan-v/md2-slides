<!-- layout: center -->
^ Quality
# Tests that let us sleep
What we test, where, and what we leave out
---
## Many small, few big
:::flow style=pyramid
- End to end | End to end: 12 for the money paths
- Integration | Integration: 180 with a real database
- Unit | Unit: 2,400 for the rules
:::
---
## Each layer has a job
| Layer | Finds | Time limit | Runs |
|---|---|---|---|
| Unit | Wrong logic | 10 ms each | On save |
| Integration | Wrong wiring | 1 s each | On push |
| End to end | Broken journeys | 5 min in total | Before release |
---
## Test behaviour, not wiring
```ts cart.test.ts {2|4-6}
// breaks on every refactor
expect(cart.applyDiscount).toHaveBeenCalledTimes(1);

// breaks when the customer pays the wrong price
cart.add(book).use("SPRING10");
expect(cart.total()).toBe(18);
```
---
## We do not test
- Code that a library already tests
- Private functions, one by one
- Exact texts and colours
|||
> [!TIP] If deleting a test would worry nobody, delete it.
---
## By the end of the quarter
:::counter
5 min | Full test run | From 23 minutes
0 | Known flaky tests | From 14
:::
