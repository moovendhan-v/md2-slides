<!-- layout: center -->
^ AI quality
# “It looks good” is not a test
How we evaluate our support assistant
---
## Three layers of checks
:::flow style=stack
- code | Rules | Valid JSON, no banned words, under 200 words
- robot | Model as judge | Is it correct, does it use the source?
- user | People | 50 answers a week, read by support
:::
---
## A test case
```json case-014.json {2|3|4-5}
{
  "question": "Can I change my delivery address?",
  "source": "help/delivery.md",
  "must_include": ["before it ships"],
  "must_not_include": ["call us"]
}
```
---
## Version by version
:::csv style=line
Version,Correct,Says I don't know
v1,71,4
v2,78,9
v3,86,12
:::
Percent of 240 test cases.
---
## A release is blocked when
- Correct answers drop by more than 2 points
- Any safety case fails
- Cost per answer rises by over 20%
---
## What we learned
- Real questions beat invented ones
- Check the judge against people every month
- Saying “I don't know” is a feature
