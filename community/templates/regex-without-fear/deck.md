<!-- layout: center; titleSize: 7 -->
^ Seven signs, ten minutes
# /don't panic/
Most patterns you need are shorter than this sentence

---
<!-- cols: 50 50 -->
^ The seven signs
# This is all we use today

| Sign | Means |
|---|---|
| . | any one character |
| \d | a digit |
| \w | a letter or a digit |
| [ab] | a or b |

|||

| Sign | Means |
|---|---|
| + | one or more of it |
| ? | maybe there |
| ^ and $ | the start and the end |

---
<!-- layout: custom:pattern-dissected -->
^ Find every date
# Read it from left to right
It finds 2026-06-14. It also finds 2026-99-99: a pattern knows shapes, not calendars.
:::cards
- \d{4} | Four digits
- - | A dash
- \d{2} | Two digits
- - | Another dash
- \d{2} | Two more
:::

---
^ Your turn
# Turn the names around

```js names.js {2}
const line = "Lovelace, Ada";
line.replace(/^(\w+), (\w+)$/, "$2 $1");
// "Ada Lovelace"
```

> [!TIP] Brackets remember. `$1` is what the first pair found.

---
^ The greedy one
# It takes as much as it can

```js greedy.js {2|3}
const html = "<b>one</b> and <b>two</b>";
html.match(/<b>.+<\/b>/)[0];   // "<b>one</b> and <b>two</b>"
html.match(/<b>.+?<\/b>/)[0];  // "<b>one</b>"
```

---
^ Know when to stop
# Some things are not for patterns

:::cards style=accent cols=3
- code | HTML | Use a real parser
- at | Mail addresses | Look for an @, then send a mail
- calendar | “Is it a real date?” | Ask a date library
:::

---
<!-- layout: custom:rubber-duck -->
^ Before you save it
# Explain it to the duck
:::cards
- What should it find? | Write three examples next to it
- What must it not find? | Write three of those, too
- Can you read it tomorrow? | If not, give it a name and a comment
:::
