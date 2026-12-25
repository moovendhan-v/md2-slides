<!-- layout: custom:pointer-map -->
^ let b = a does not copy
# Two names, one list
Add something to b, and a has it too. It was never two lists.
:::cards
- count | 3
- a | ["tea", "milk"]
- b | the same list as a
- c = [...a] | ["tea", "milk"], a new one
:::
