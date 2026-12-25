<!-- layout: custom:loud-blocks-page -->
^ Architecture, without a fight
# One big app or many small ones?
You will be asked. Here is how to answer.

---
<!-- layout: custom:loud-blocks-page -->
^ First
# What are we talking about?
:::cards
- cube | A monolith | One program, one database, one deploy
- circles-four | Microservices | Many programs, each with its own data
- squares-four | A modular monolith | One deploy, but clear walls inside
- warning | A distributed monolith | Many programs that must all deploy together. Avoid
:::

---
<!-- layout: custom:loud-blocks-page -->
^ The bill
# What small services cost
A function call never times out. A network call does.
:::cards
- wifi-slash | The network | Calls fail, and they come twice
- database | No shared transaction | Undo has to be written by hand
- magnifying-glass | Finding a bug | It crossed five log files
- users | People | Each service needs somebody at night
:::

---
<!-- layout: custom:loud-blocks-page -->
^ What you get
# When they are worth it
:::cards
- users-three | Many teams | They stop waiting for each other
- rocket-launch | Different speeds | One part ships daily, one yearly
- arrows-out | Different sizes | Only search needs forty servers
- shield-check | Hard walls | Payments must not see the rest
:::

---
<!-- layout: custom:loud-blocks-page -->
^ Walls first
# A module is just a rule
No new servers needed. The build fails if somebody climbs over.
```js
// eslint.config.js
"no-restricted-imports": ["error", {
  patterns: [{
    group: ["@/billing/*", "!@/billing/api"],
    message: "Use @/billing/api",
  }],
}]
```
:::cards
- door | One front door | billing/api
- lock | The rest is private | tables too
:::

---
<!-- layout: custom:loud-blocks-page -->
^ Decide
# Four honest questions
Three times no? Stay with one app. You can change later.
:::cards
- number-circle-one | More than three teams? | Fewer can share one repo
- number-circle-two | Do deploys collide? | Measure it for a month
- number-circle-three | Are the borders clear? | If you guess, you guess wrong
- number-circle-four | Can we run ten of them? | Logs, alerts, on-call
:::

---
<!-- layout: custom:loud-blocks-page -->
^ If yes
# Take out one, not all
:::cards
- number-circle-one | Pick the edge | Something few parts depend on
- number-circle-two | Give it a door | Everybody calls the module
- number-circle-three | Move its data | The hard part. Take your time
- number-circle-four | Then move the code | And live with it for a quarter
:::
