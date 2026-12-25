<!-- layout: custom:glass-bento-page -->
^ Hello, I'm Robin
# I make slow things fast
Backend developer. Six years, two companies, one very old bicycle.

---
<!-- layout: custom:glass-bento-page -->
^ At a glance
# What I do
:::cards
- database | Data that keeps up | I like the part between the database and the screen
- code | Go and TypeScript | every day
- cloud | Kubernetes | enough to be careful
- chalkboard-teacher | Teaching | a workshop each month
- bicycle | Offline | 80 km on Sundays
:::

---
<!-- layout: custom:glass-bento-page -->
^ One project
# The report that took a night
Say what it was like before, what you did, and what changed.
:::cards
- timer | 9 hours → 6 minutes | The monthly report for 400 shops
- magnifying-glass | I found | 2 million tiny queries
- wrench | I did | one query, and a table for sums
- users | With | two colleagues from finance
- lightbulb | I learned | to ask who reads it. A third of it, nobody
:::

---
<!-- layout: custom:glass-bento-page -->
^ Some code I like
# Small, and it says why
```go
// Shops close at midnight in
// their own time zone, not ours.
func Closed(s Shop, t time.Time) bool {
	local := t.In(s.Zone)
	return local.Format(time.DateOnly) >
		s.Day
}
```
:::cards
- chat-circle-text | A comment | with the reason, not the what
- test-tube | A test | for each time zone we have
:::

---
<!-- layout: custom:glass-bento-page -->
^ Working with me
# What you will notice
:::cards
- pencil-line | I write things down | Short notes, before and after. You can read them when you like
- question | I ask early | even if it sounds silly
- git-pull-request | Small changes | easy to review
- clock | Mornings | that is when I think
- warning | I forget lunch | please say something
:::

---
<!-- layout: custom:glass-bento-page -->
^ And you?
# What I'm looking for
My questions for you are at least as important.
:::cards
- users-three | A team that talks | And finishes things. How do you decide what comes next?
- stairs | Something to learn | what is hard here?
- bell | On-call | how often did it ring last month?
- house | Two days at home | or three
:::
