<!-- layout: center; titleSize: 9 -->
^ Why your page says this
# CafÃ©
Nobody typed that. So where does it come from?

---
^ Three ways to count
# How long is “é”?

:::stats style=big
- 1 | letter you see
- 1 or 2 | code points
- 2 or 3 | bytes in UTF-8
:::

It can be one sign, or an e with an accent put on top.

---
<!-- layout: custom:byte-layout -->
^ UTF-8
# Simple letters are short, others take more
“Hi é🙂” is five signs on the screen, and nine bytes on the disk.
:::cards
- H | 1 byte
- i | 1 byte
- space | 1 byte
- é | 2 bytes
- 🙂 | 4 bytes
:::

---
^ What went wrong
# Written in one alphabet, read in another

:::flow style=pipeline
- pencil | é is saved | as two bytes
- eyeglasses | Someone reads | each byte alone
- warning | Ã© | two strange letters
:::

> [!TIP] Say it everywhere: the file, the database, the page. All of them UTF-8.

---
^ In the code
# Ask what you really want to count

```js count.js
"🙂".length;           // 2
[..."🙂"].length;      // 1
"👩‍💻".length;           // 5
[..."👩‍💻"].length;      // 3
```

The last one is a woman, a joiner and a laptop.

---
^ Better
# Count what a person would count

```js segments.js
const parts = new Intl.Segmenter("en", { granularity: "grapheme" });

[...parts.segment("👩‍💻")].length; // 1
```

---
^ Take home
# Three habits

:::cards style=numbered cols=3
- scissors | Don't cut blindly | You may cut an emoji in half
- equals | Normalize first | Before you compare two names
- user | Leave names alone | People know how they are written
:::
