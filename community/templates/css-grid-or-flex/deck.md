<!-- layout: center; titleSize: 6; bg: linear-gradient(135deg,#db2777,#f97316); color: #ffffff; accent: #fef3c7 -->
^ Settle it once
# Grid or flexbox?
The answer is one question long

---
<!-- cols: 50 50 -->
^ The question
# Who decides about the space?

### The content: flexbox
A row of buttons. Each is as wide as its word, and the rest is shared.

|||

### The layout: grid
A page of cards. The lines are there first, and things are put between them.

---
^ Flexbox
# A bar that sorts itself out

```css bar.css {2-4}
.bar {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.bar .search { flex: 1; }
```

> [!TIP] `flex: 1` says: I take what the others leave.

---
^ Grid
# Cards that find their own number of columns

```css cards.css {3}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: 1.5rem;
}
```

Note: Make the window narrow here. No media query is needed.

---
^ Together
# Most pages use both

:::cards style=iconLeft cols=2
- squares-four | The page | Grid: menu, content, side
- rows | The top bar | Flexbox: logo, search, face
- cards | The list of cards | Grid: even columns
- text-align-left | Inside one card | Flexbox: text up, button down
:::

---
<!-- layout: custom:traffic-light -->
^ While we are here
# How to move something to the middle
:::cards
- place-items: center | On a grid, this one line is all.
- margin: auto | Fine, as long as you know in which direction.
- position: absolute; left: 47% | Please don't. It is only the middle on your screen.
:::

---
^ Everybody does it once
# Three classic surprises

:::list style=number
- A long word makes the column wider: give it `min-width: 0`
- `height: 100%` does nothing if the parent has no height
- `gap` is not `margin`: there is none at the outside
:::
