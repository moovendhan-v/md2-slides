<!-- layout: center -->
^ Site speed
# How fast do we feel?
Core Web Vitals from real visitors
---
## Three questions, three numbers
:::cards style=accent cols=3
- image | LCP: is it there yet? | Main content within 2.5 s
- cursor-click | INP: does it react? | Response within 200 ms
- layout | CLS: does it stay still? | Shift below 0.1
:::
---
## Our pages
| Page | LCP | INP | CLS |
|---|---|---|---|
| Home | 1.9 s | 120 ms | 0.02 |
| Search | 2.4 s | **310 ms** | 0.05 |
| Product | **4.1 s** | 160 ms | **0.24** |
**Bold** values miss the target. Slowest quarter of mobile visits.
---
## Product page: what takes 4.1 s
:::chart style=bar
- Image | 1.7
- Scripts | 1.1
- Server | 0.8
- Fonts | 0.5
:::
---
## The fix is one line per problem
```html product.html {1|2|3}
<link rel="preload" as="image" href="/hero.avif">
<img src="/hero.avif" width="1200" height="800" alt="Red bike">
<script src="/reviews.js" defer></script>
```
---
## Keep it fast
- A speed budget in CI: no page over 200 KB of script
- Weekly numbers from real visitors
- One owner per page
