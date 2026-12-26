^ Six weeks, one task a day
# Level up for the coding interview
You don't need 500 tasks. You need eight patterns

---
^ The map
# Six levels

:::timeline style=v
- Week 1 | Arrays and hash maps: count, group, find a pair
- Week 2 | Two pointers and the sliding window
- Week 3 | Stacks and binary search
- Week 4 | Trees and graphs: go deep, or go wide
- Week 5 | Heaps, and a first look at dynamic programming
- Week 6 | Practise out loud, with a friend and a clock
:::

---
^ Spot the pattern
# The task tells you what it wants

| When you read | Think of |
|---|---|
| “a pair that adds up to” | A hash map |
| “the longest part without” | A sliding window |
| “the k largest” | A heap |
| “the shortest way” | Breadth-first search |
| “how many ways” | Dynamic programming |

---
^ The longest part without a repeated letter
# A frame that slides

```python longest.py {4-5|6-7}
def longest_unique(text):
    seen, start, best = {}, 0, 0
    for i, c in enumerate(text):
        if c in seen and seen[c] >= start:
            start = seen[c] + 1
        seen[c] = i
        best = max(best, i - start + 1)
    return best
```

---
^ In the room
# 45 minutes, well spent

:::chart style=bar
- Ask | 5
- Example | 5
- Your plan | 5
- Code | 20
- Odd input | 7
- Questions | 3
:::

---
^ Say it out loud
# They can't see what you think

:::cards style=quote cols=2
- question | “Can the list be empty?” | You look for the edges
- clock | “The slow way is n². Let me start there” | You have something that works
- magnifying-glass | “A map. I look things up a lot” | You choose for a reason
- hand | “I'm stuck. May I think for a minute?” | That is allowed
:::

---
^ One task a day
# How to practise so that it stays

:::list style=check
- 30 minutes alone. Then read the answer without a bad feeling
- Close it, and write it again from memory
- Note the pattern in one sentence
- Do it once more after three days
:::

---
<!-- layout: center -->
^ Before you go in
# They want you to pass
They need a colleague. You are there to find out if it fits
