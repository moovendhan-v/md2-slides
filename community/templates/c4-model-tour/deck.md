<!-- layout: center -->
^ Architecture, at four zoom levels
# A map of our booking system
Context → containers → components → code
---
## Zoom like a map
:::cards style=numbered cols=4
- globe | Context | Who uses it, and what it talks to
- cube | Containers | Apps and data stores we run
- puzzle-piece | Components | Parts inside one container
- code | Code | Classes, only when needed
:::
---
## Level 1: Context
```mermaid
flowchart TB
  G([Guest]) --> B[Booking system]
  S([Hotel staff]) --> B
  B --> P[Payment provider]
  B --> M[Email service]
```
---
## Level 2: Containers
```mermaid
flowchart LR
  W[Web app<br/>React] --> A[API<br/>Go]
  K[Staff app<br/>Mobile] --> A
  A --> D[(PostgreSQL)]
  A --> Q[[Job queue]]
  Q --> J[Mail worker<br/>Go]
```
---
## Level 3: Inside the API
```mermaid
flowchart LR
  H[Booking handler] --> R[Room search]
  H --> C[Price calculator]
  H --> Y[Payment client]
  R --> D[(PostgreSQL)]
```
---
## Rules for our diagrams
- One level per picture, never mixed
- Every arrow says what flows, or gets removed
- Text files in the repo, reviewed like code
