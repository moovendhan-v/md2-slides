^ OpenTelemetry
# See one click travel through five services
From nothing to the first trace

---
^ Without it
# Every log says “I was fast”

:::cards cols=3
- storefront | Shop | “200 in 3.1 s”
- shopping-cart | Cart | “200 in 40 ms”
- credit-card | Payment | “200 in 90 ms”
:::

Where are the other three seconds?

---
^ With it
# There they are

:::chart style=bar
- Shop | 3100
- Cart | 40
- Stock, 48 calls | 2800
- Payment | 90
- Mail | 60
:::

Milliseconds in each part. One request asked for the stock of every item, one after the other.

---
^ Only three words
# Trace, span, attribute

:::cards style=numbered
- path | Trace | Everything that happened for one click
- arrows-horizontal | Span | One piece of work, with a start, an end and a parent
- tag | Attribute | A detail on a span, such as the order number
:::

---
^ How it stays together
# One line in the header does it

```http
GET /stock/42 HTTP/1.1
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
```

The long number is the trace, the short one is the span that called. Whoever drops this header cuts the picture in two.

---
^ Step 1: Node.js, without touching the code
# Start it with one more option

:::terminal bash
$ npm i @opentelemetry/api @opentelemetry/auto-instrumentations-node
$ export OTEL_SERVICE_NAME=shop
$ export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
$ node --require @opentelemetry/auto-instrumentations-node/register app.js
:::

Web requests and many database calls now show up by themselves.

---
^ Step 2: what only you know
# Add a span where the business happens

```ts checkout.ts {2|4|6}
import { trace } from "@opentelemetry/api";
const tracer = trace.getTracer("checkout");

await tracer.startActiveSpan("reserve stock", async (span) => {
  try {
    span.setAttribute("order.items", items.length);
    await reserve(items);
  } finally { span.end(); }
});
```

---
^ Step 3
# Put a collector in between

:::flow style=pipeline
- cube | Your apps | send it once
- funnel | Collector | filters and samples
- chart-line | Any tool | can be changed
:::

> [!WARNING] No names, mails or tokens in attributes. Take them out in the collector, too.
