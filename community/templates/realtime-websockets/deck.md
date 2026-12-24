<!-- layout: center -->
^ Real time
# Stop asking “anything new?”
How live updates reach the browser
---
## Three ways to be live
| Way | Direction | Best for |
|---|---|---|
| Polling | Client asks | Updates once a minute |
| Server-sent events | Server to client | Feeds, progress, AI answers |
| WebSocket | Both ways | Chat, games, shared editing |
---
## One handshake, then talk freely
```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: HTTP: may we upgrade?
  S-->>B: 101 Switching Protocols
  B->>S: typing...
  S->>B: new message
  S->>B: new message
```
---
## Connections will drop
```js live.js {4|5}
let tries = 0;
function connect() {
  const ws = new WebSocket("wss://example.com/live");
  ws.onopen = () => { tries = 0; };
  ws.onclose = () => setTimeout(connect, Math.min(30000, 1000 * 2 ** tries++));
}
connect();
```
---
## More than one server
```mermaid
flowchart LR
  A[Anna] --> S1[Server 1]
  B[Ben] --> S2[Server 2]
  S1 <--> P{{Pub/sub}}
  S2 <--> P
```
Anna and Ben are on different servers. Pub/sub carries the message across.
---
## Before going live
- [ ] Check the login on connect, not only on the page
- [ ] Ping every 30 seconds
- [ ] Fetch missed messages after a reconnect
- [ ] Limit message size and rate
