<!-- layout: center; titleSize: 7 -->
^ A small feature with a long tail
# Page 5,000, please
What the database does when you ask for that

---
^ The usual way
# Skip some, take some

```sql offset.sql {4}
SELECT id, title
FROM articles
ORDER BY created_at DESC, id DESC
LIMIT 20 OFFSET 99980;
```

> [!WARNING] It reads 100,000 rows, and throws 99,980 of them away.

---
^ The second problem
# Somebody writes while you read

:::flow style=steps
- eye | You see page 1 | articles 100 to 81
- plus | A new one arrives | everything moves down
- copy | You open page 2 | article 81, again
:::

---
^ The other way
# Remember where you stopped

```sql cursor.sql {3}
SELECT id, title
FROM articles
WHERE (created_at, id) < ('2026-06-14 09:00', 8123)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

> [!TIP] With an index on both columns, the last page is as fast as the first.

---
^ In the API
# Hand out a bookmark

```json response.json {3}
{
  "items": ["…20 articles…"],
  "next": "eyJpZCI6ODEyM30",
  "hasMore": true
}
```

Don't explain what is inside `next`. Then you can change it later.

---
^ Which one?
# Look at how people use it

| | Page numbers | Bookmark |
|---|---|---|
| Jump to page 12 | Yes | No |
| Endless list | Doubles and gaps | Good |
| Very long tables | Slow at the end | Fast |
| A small admin list | Good enough | More work |

---
<!-- layout: custom:rubber-duck -->
^ Before you build it
# Three questions for the duck
:::cards
- Does anybody go past page three? | Maybe they need a search, not pages
- Is the order always clear? | Two rows with the same time need a second rule
- What is the largest page? | If you don't say, someone will ask for a million
:::
