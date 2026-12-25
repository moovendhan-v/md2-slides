<!-- layout: custom:neon-road-page -->
^ TRAFFIC AT NIGHT
# Who takes the next one?
Load balancing, from two servers to two hundred.

---
<!-- layout: custom:neon-road-page -->
^ WHY
# One lane isn't enough
:::cards
- More cars | Four servers take four times as many
- A breakdown | One stops, the others go on
- Roadworks | Update one at a time, and nobody notices
:::

---
<!-- layout: custom:neon-road-page -->
^ THE RULES
# Three ways to choose
:::cards
- Take turns | Round robin. Good when all requests are alike
- The shortest queue | Least connections. Good when some take long
- Always the same lane | Hash the user. Good for a warm cache
:::

---
<!-- layout: custom:neon-road-page -->
^ IN REAL LIFE
# Eight lines of nginx
```nginx
upstream shop {
  least_conn;
  server 10.0.0.1:3000 max_fails=3;
  server 10.0.0.2:3000 max_fails=3;
  server 10.0.0.3:3000 backup;
}
location / { proxy_pass http://shop; }
```
:::cards
- max_fails | Three misses, then a break
- backup | Only if the others are gone
:::

---
<!-- layout: custom:neon-road-page -->
^ ARE YOU THERE?
# Health checks
Ask the right question, or you will switch off everything at once.
:::cards
- “Is it running?” | If not, start it again
- “Can it take work?” | If not, send it nothing for now
- “Is the database up?” | Careful: then all say no together
:::

---
<!-- layout: custom:neon-road-page -->
^ CRASHES
# What goes wrong
:::cards
- Login on one server | Next click, another server, logged out
- Everyone tries again | And a small jam becomes a big one
- The balancer itself | Who balances the balancer? You need two
:::

---
<!-- layout: custom:neon-road-page -->
^ LAST EXIT
# Start simple
Take turns, one health check, two balancers. Change it when you have measured something.
