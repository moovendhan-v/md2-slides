<!-- layout: center -->
^ HTTP
# Cache-Control in plain words
Which header does what
---
## Say it to the browser
| You write | It means |
|---|---|
| max-age=600 | Don't ask me for 10 minutes |
| no-cache | Keep it, but ask before using it |
| no-store | Never write it down |
| private | For this browser only, not the CDN |
| immutable | This will never change |
---
## Which one do I need?
```mermaid
flowchart LR
  A{Personal data?} -->|yes| B[private, no-store]
  A -->|no| C{Hash in the<br/>file name?}
  C -->|yes| D[max-age=31536000,<br/>immutable]
  C -->|no| E[no-cache + ETag]
```
---
## Has it changed?
```http first answer {2}
HTTP/1.1 200 OK
ETag: "a41f"
```
```http next request and answer {1|3}
If-None-Match: "a41f"

HTTP/1.1 304 Not Modified
```
A 304 has no body, so it costs almost nothing.
---
## Mistakes we made
> [!DANGER] One year on `index.html`: some visitors kept the old site for weeks.
> [!WARNING] `no-cache` on a private page: the CDN still stored it.
