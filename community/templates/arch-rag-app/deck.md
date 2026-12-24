<!-- layout: center -->
^ AI
# Answers from our own documents
And where every answer comes from
---
## Two paths, one index
```arch
User => Next.js: question
Next.js => FastAPI: stream
FastAPI => Claude: prompt
FastAPI -> Qdrant: top 8 chunks
FastAPI -> Redis: history
Every night {
  S3 | documents
  Airflow | split and clean
  Embeddings [openai]
}
S3 --> Airflow --> Embeddings --> Qdrant: upsert
```
---
## How we know it is good
:::stats style=boxed
- 92% | Answers with a source
- 1.8 s | First word on screen
- 240 | Test questions per release
- $0.011 | Per answer
:::
---
## If a part is down
| Part | What people see |
|---|---|
| Vector search | Keyword search and a notice |
| Language model | The documents, without a summary |
| History | Each question stands alone |
