<!-- layout: center -->
^ API policy
# We won't break your code on a Tuesday
How our public API changes
---
## What counts as breaking?
### Safe, any time
- A new optional field
- A new endpoint
- A new error detail text
|||
### Breaking, new version
- Removing or renaming a field
- A new required input
- A different default
---
## Pick a version with a date
```http request {3}
GET /v1/orders HTTP/1.1
Host: api.example.com
Api-Version: 2027-03-01
```
No header means the version from the day you signed up.
---
## The life of a version
```mermaid
flowchart LR
  C([Current]) -->|newer version| S([Supported])
  S -->|12 months| D([Deprecated])
  D -->|6 months' notice| R([Removed])
```
---
## How you hear about it
:::cards cols=3
- envelope | Email | To the technical contact, three times
- arrow-bend-up-left | Response header | `Sunset` with the end date
- chart-line | Dashboard | Your calls to old versions
:::
