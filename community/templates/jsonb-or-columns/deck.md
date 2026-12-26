^ Postgres
# JSONB, or just a column?
A decision you make once and live with for years

---
^ Why we like it
# It is so easy to begin with

```sql
ALTER TABLE products ADD COLUMN details jsonb NOT NULL DEFAULT '{}';
```

No migration for the next field, or the one after. Two years later, nobody knows what is in there.

---
^ The rule
# Ask four questions about the field

| Question | Yes means |
|---|---|
| Does every row have it? | Column |
| Do you filter, join or sort by it? | Column |
| Must it be right, such as a price? | Column |
| Does it differ from row to row? | JSONB |

---
^ Good places
# JSONB is at home here

:::cards style=glass cols=3
- sliders | Product details | A shirt has a size, a laptop has ports
- webhooks-logo | What came in | Keep a webhook as it was sent
- gear | Settings | Many, rarely asked for, never joined
:::

---
^ Reading
# Three signs do most of the work

```sql {2|3|4}
SELECT
  details -> 'size'            AS as_json,
  details ->> 'size'           AS as_text,
  details @> '{"color":"red"}' AS is_red
FROM products;
```

One arrow gives JSON, two arrows give text. The third asks “does it contain this?”

---
^ Making it fast
# The index has to fit the question

```sql {1-2|4-5}
-- for: details @> '{"color":"red"}'
CREATE INDEX ON products USING gin (details jsonb_path_ops);

-- for: details ->> 'sku' = 'A-100'
CREATE INDEX ON products ((details ->> 'sku'));
```

The first index does nothing for the second question.

---
^ Too late?
# Move a field out, in four small steps

:::flow style=steps
- plus | Add the column | Empty, may be null
- pencil | Write to both | From the new release on
- copy | Copy the old rows | In small batches
- trash | Read the column | Then drop the key
:::

---
^ If you keep it
# Put a fence around it

:::list style=check
- A CHECK for keys that must be there
- One type in the code that describes it, and is used for writing
- A line in the docs for every key
- No JSON inside of JSON inside of JSON
:::
