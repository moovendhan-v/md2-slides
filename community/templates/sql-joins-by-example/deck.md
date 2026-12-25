<!-- layout: center; titleSize: 8 -->
^ With only two small tables
# Joins, by hand
If you can match socks, you can join tables

---
<!-- cols: 50 50 -->
^ Our whole database
# People, and their pets

### people
| id | name |
|---|---|
| 1 | Ana |
| 2 | Tom |
| 3 | Mia |

|||

### pets
| owner | pet |
|---|---|
| 1 | Cat |
| 1 | Fish |
| 2 | Dog |
| 9 | Bird |

---
<!-- cols: 60 40 -->
^ Question 1
# Who owns which pet?

```sql inner.sql
SELECT name, pet
FROM people
JOIN pets ON pets.owner = people.id;
```

|||

| name | pet |
|---|---|
| Ana | Cat |
| Ana | Fish |
| Tom | Dog |

Note: Ask where Mia and the bird are. Both have no partner, so both are missing.

---
<!-- cols: 60 40 -->
^ Question 2
# Everybody, with or without a pet?

```sql left.sql {3}
SELECT name, pet
FROM people
LEFT JOIN pets ON pets.owner = people.id;
```

|||

| name | pet |
|---|---|
| Ana | Cat |
| Ana | Fish |
| Tom | Dog |
| Mia | – |

---
^ Question 3
# Who has no pet at all?

```sql none.sql {4}
SELECT name
FROM people
LEFT JOIN pets ON pets.owner = people.id
WHERE pets.owner IS NULL;
```

> [!SUCCESS] Only Mia. This one is worth remembering.

---
^ The classic mistake
# Why is Ana in there twice?

:::cards style=iconLeft cols=1
- cat | One row for each match | Ana has two pets, so she comes twice
- calculator | Careful with sums | Add up her rent here, and she pays it twice
- check | Count first, then join | Or count people with DISTINCT
:::

---
^ Take this home
# Say it as a sentence

:::list style=check
- JOIN: “only where both exist”
- LEFT JOIN: “all of the first, and what fits”
- LEFT JOIN … IS NULL: “those without”
:::
