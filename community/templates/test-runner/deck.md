<!-- layout: custom:test-runner -->
^ npm test cart
# One red line is worth ten green ones
It found the bug before a customer did.
:::cards
- check | adds one item | 4 ms
- check | adds the same item twice | 3 ms
- check | removes an item | 2 ms
- x | adds prices typed by hand | 105, not 15
- check | shows an empty cart | 1 ms
- minus | applies a voucher | skipped
:::
