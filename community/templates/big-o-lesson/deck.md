<!-- layout: center -->
^ Lesson 4
# What happens with a million?
Big O notation without fear
---
## Count steps, not seconds
```python contains.py {2-3}
def contains(items, x):
    for item in items:      # n times
        if item == x:
            return True
    return False
```
Twice the items, twice the steps: that is O(n).
---
## The same job, a better way
```python binary.py {4|5-7}
def contains(items, x):     # items are sorted
    lo, hi = 0, len(items)
    while lo < hi:
        mid = (lo + hi) // 2
        if items[mid] == x: return True
        if items[mid] < x: lo = mid + 1
        else: hi = mid
    return False
```
Each step throws half away: O(log n).
---
## Steps for one million items
| Name | Example | Steps |
|---|---|---|
| O(1) | Look up a key | 1 |
| O(log n) | Binary search | 20 |
| O(n) | Read a list | 1,000,000 |
| O(n log n) | Sort | 20,000,000 |
| O(n²) | Compare all pairs | 1,000,000,000,000 |
---
## Your turn
1. A loop inside a loop: what is it?
2. Two loops, one after the other?
3. A loop that doubles `i` each time?
Note: Answers: O(n²), O(n), O(log n). Let students explain before you do.
---
<!-- layout: statement -->
# For ten items, choose the simple one
