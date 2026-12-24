<!-- layout: center -->
^ AI engineering
# Give the model an open book
Retrieval-augmented generation, explained
---
## The problem
- A model does not know your documents
- It answers anyway, and sounds sure
- Training it again is slow and costly
|||
> [!TIP] Look up the right pages first, then ask the question.
---
## Two pipelines
```mermaid
flowchart LR
  D[Documents] --> C[Split and embed] --> V[(Vector index)]
  Q[Question] --> R[Search]
  V --> R
  R --> M[Model reads sources] --> A[Answer]
```
---
## The prompt matters
```text prompt {1|3-5|7}
Answer using only the sources below.

[1] Refunds are possible within 30 days.
[2] Sale items cannot be returned.
Question: Can I return a sale item after a week?

If the sources don't say, answer "I don't know".
```
---
## Where it breaks
| Symptom | Look at |
|---|---|
| The right page is never found | Split size, search by keyword too |
| Found but ignored | Too many sources, wrong order |
| Correct but outdated | How often you rebuild the index |
| Shows secret files | Filter by the user's rights before the search |
---
<!-- layout: statement -->
^ Rule of thumb
# Fix the search before you change the model
