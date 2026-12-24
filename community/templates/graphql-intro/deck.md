<!-- layout: center -->
^ For REST developers
# Ask for exactly what you need
GraphQL in one lunch break
---
## One screen, three requests
### REST
```http requests
GET /users/7
GET /users/7/orders
GET /orders/91/items
```
|||
### GraphQL
```graphql query {3|4-5}
query {
  user(id: 7) {
    name
    orders(last: 1) {
      items { title price }
    }
  }
}
```
---
## The schema is the contract
```graphql schema.graphql
type User {
  id: ID!
  name: String!
  orders(last: Int): [Order!]!
}

type Query {
  user(id: ID!): User
}
```
`!` means it is never null.
---
## The N+1 trap
```mermaid
sequenceDiagram
  participant G as GraphQL
  participant D as Database
  G->>D: 1 query for 50 users
  loop for each user
    G->>D: 1 query for orders
  end
  Note over G,D: 51 queries. A data loader makes it 2.
```
---
## Should we use it?
### Good fit
- Many clients, many shapes of data
- Slow mobile networks
|||
### Poor fit
- One client and simple pages
- Files and streaming
- Heavy use of HTTP caching
