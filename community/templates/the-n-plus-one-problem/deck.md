<!-- layout: center; titleSize: 7 -->
^ Why is this list so slow?
# 101 trips to the shop
One for the list, and one for each thing on it

---
^ It looks innocent
# Can you see it?

```js posts.js {4}
const posts = await db.post.findMany({ take: 100 });

for (const post of posts) {
  post.author = await db.user.find(post.authorId);
}
```

> [!WARNING] The loop asks 100 times. On your computer that is quick, because there are three posts.

---
^ What the database sees
# The same question, again and again

:::terminal query log
SELECT * FROM posts LIMIT 100
SELECT * FROM users WHERE id = 7
SELECT * FROM users WHERE id = 12
SELECT * FROM users WHERE id = 7
SELECT * FROM users WHERE id = 31
... 96 more
:::

---
^ It adds up
# It is the way, not the work

:::chart style=bar
- 101 queries | 210
- 2 queries | 6
- 1 join | 4
:::

Milliseconds, if each trip to the database takes two. An example, so measure your own.

---
^ The fix
# Ask once for all of them

```sql two-queries.sql {3}
SELECT * FROM posts LIMIT 100;

SELECT * FROM users WHERE id IN (7, 12, 31);
```

```js with-orm.js
db.post.findMany({ take: 100, include: { author: true } });
```

---
^ Where it hides
# Look in these four places

:::cards style=iconLeft cols=2
- repeat | A loop with await | The classic
- code | A template | {{ post.author.name }}
- graph | A GraphQL resolver | Use a loader that collects the ids
- list-dashes | A list endpoint | Which calls a detail function
:::

---
^ Never again
# Let a test count

```js posts.test.js {3}
test("the list needs two queries", async () => {
  const queries = await countQueries(() => getPosts());
  expect(queries).toBeLessThanOrEqual(2);
});
```
