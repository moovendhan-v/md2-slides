<!-- layout: custom:whiteboard-page -->
^ 45 minutes, one whiteboard
# Design a link shortener
It isn't about the right answer. They want to hear you think.

---
<!-- layout: custom:whiteboard-page -->
^ the plan
# Don't draw yet
Say this plan out loud. It buys you time.
:::cards
- arrow-right | Ask | 5 minutes
- arrow-right | Count | 5 minutes
- arrow-right | Draw | 10 minutes
- arrow-right | Go deep | 20 minutes
- Weak spots | 5 minutes
:::

---
<!-- layout: custom:whiteboard-page -->
^ ask
# “Who uses it, and how much?”
Write the answers on the board. You will need them.
:::cards
- What must it do? | Make a short link, follow it
- What not? | No accounts, no statistics
- How many? | 100 million new links a month
- What hurts? | A link that is slow, or gone
:::

---
<!-- layout: custom:whiteboard-page -->
^ count
# Rough numbers are enough
```text
100 M links / month   ≈  40 writes / second
100 reads per write   ≈  4,000 reads / second
100 M × 500 bytes     ≈  50 GB / month
× 12 months × 5       ≈  3 TB in five years
```
:::cards
- So? | Reading is the hard part, not writing
:::

---
<!-- layout: custom:whiteboard-page -->
^ draw
# The path of one click
Start with the simplest thing that works.
:::cards
- arrow-right | Browser | GET /x7Kp2
- arrow-right | Load balancer | any server will do
- arrow-right | Service | keeps nothing itself
- arrow-right | Cache | nine of ten end here
- Database | code → address
:::

---
<!-- layout: custom:whiteboard-page -->
^ go deep
# Where does x7Kp2 come from?
Say two ways, compare them, choose one.
:::cards
- Hash the address | Two can clash. You have to check
- Count up, in base 62 | No clash, but people can guess the next
- Hand out blocks of numbers | Each server takes 1,000. My choice
:::

---
<!-- layout: custom:whiteboard-page -->
^ weak spots
# Say it before they do
:::cards
- The cache dies | Can the database take it?
- One link goes viral | Keep it on every server
- Bad links | Check them when they are made
- A second region | Who hands out the numbers?
:::
