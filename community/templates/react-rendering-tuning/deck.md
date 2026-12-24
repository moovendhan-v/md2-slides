<!-- layout: center -->
^ Frontend performance
# Why does typing feel slow?
Finding needless renders in React
---
## Measure first
:::flow style=steps
- record | Record | React profiler
- sort-descending | Rank | Slowest commits
- question | Ask why | State, props, parent?
- wrench | Fix one | Then measure again
:::
---
## Cause 1: State too high up
```jsx Page.jsx {2}
function Page() {
  const [text, setText] = useState("");
  return <><Search value={text} onChange={setText} /><HugeTable /></>;
}
```
Every key press renders the huge table.
---
## Fix: move the state down
```jsx Page.jsx {1-4|7}
function SearchBox() {
  const [text, setText] = useState("");
  return <Search value={text} onChange={setText} />;
}

function Page() {
  return <><SearchBox /><HugeTable /></>;
}
```
---
## Other usual suspects
| Symptom | Likely cause | Fix |
|---|---|---|
| A long list scrolls badly | 5,000 rows in the page | Draw only visible rows |
| Everything renders on login | One big context | Split it by topic |
| Slow first load | All pages in one file | Load pages when needed |
---
## Result
:::counter
14ms | Per key press | From 210 ms
320 | Rows drawn less | On each render
:::
