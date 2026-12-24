<!-- layout: center -->
^ How the internet works
# It's always DNS
What happens before the first byte
---
## Four questions for one address
```mermaid
sequenceDiagram
  participant Y as You
  participant R as Resolver
  participant O as Root
  participant T as .com servers
  participant A as Name server
  Y->>R: Where is shop.example.com?
  R->>O: Who knows .com?
  R->>T: Who knows example.com?
  R->>A: Where is shop?
  A-->>R: 203.0.113.10
  R-->>Y: 203.0.113.10
```
---
## Records you will meet
| Type | Says | Example |
|---|---|---|
| A / AAAA | The address | 203.0.113.10 |
| CNAME | Same as that name | shops.host.example |
| MX | Mail goes there | 10 mail.example.com |
| TXT | A note, often a proof | v=spf1 -all |
---
## Ask it yourself
:::terminal dig
$ dig +short shop.example.com
203.0.113.10
$ dig shop.example.com | grep -A1 ANSWER
;; ANSWER SECTION:
shop.example.com.  300  IN  A  203.0.113.10
:::
300 is the time to live: others may remember this for 5 minutes.
---
## Moving to a new server
:::flow style=steps
- clock | Day before | Lower TTL to 60
- arrows-left-right | Switch | Change the record
- eye | Wait | Old server stays on
- check | After | Raise TTL again
:::
---
## Three classic mistakes
- Lowering the TTL after the move, not before
- A CNAME on the bare domain
- Forgetting that “not found” is remembered too
