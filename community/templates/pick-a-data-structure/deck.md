<!-- layout: center; titleSize: 6.5 -->
^ Before you make the loop faster
# Is it in the right box?
Five boxes, and when to use which

---
^ A real function
# This took 40 seconds

```js slow.js {3}
function newOnes(incoming, known) {
  return incoming.filter(
    (id) => !known.includes(id)
  );
}
```

> [!WARNING] 100,000 new ids, 100,000 known ones: up to ten billion looks.

---
^ One line later
# Now it is done before you blink

```js fast.js {2}
function newOnes(incoming, known) {
  const seen = new Set(known);
  return incoming.filter((id) => !seen.has(id));
}
```

Same result, same length. Only the box is different.

---
<!-- layout: custom:hash-buckets -->
^ Set and Map
# Why it is so quick
It doesn't look through the list. It knows the place.
:::cards
- id-4411 | seen
- id-0082 | seen
- id-7310 | seen
- id-1956 | (empty: it is new)
:::

---
^ The five boxes
# What are you going to ask it?

| You ask | Take |
|---|---|
| What is number 5? | Array |
| Is it in there? | Set |
| What belongs to this name? | Map |
| Who came first? | Queue |
| What lies between A and B? | Sorted list or tree |

---
<!-- layout: custom:binary-tree -->
^ When order matters
# A tree keeps it sorted
Your database index is one, only much wider.
:::cards
- M | half is gone
- F | A to L
- T | N to Z
- C | Ana, Ben
- J | Ida, Kim
- P | Nora, Omar
- W | Uma, Zoe
:::

---
^ But first
# Don't change what isn't slow

:::cards style=outline cols=2
- list-dashes | Twenty things | Take a list. Nobody will notice
- timer | Twenty thousand | Measure, then choose the box
:::
