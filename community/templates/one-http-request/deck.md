<!-- layout: center; titleSize: 7 -->
^ Half a second, in slow motion
# You press Enter
What happens before you see anything

---
^ The journey
# Five stops

:::flow style=steps
- address-book | Name | who is shop.example?
- handshake | Hello | open a connection
- lock | Secret | agree on a key
- paper-plane-tilt | Question | GET /shoes
- package | Answer | 200, here you are
:::

A visit soon after can skip the first three.

---
^ The question
# It is just text

```http request.http {1|2-4}
GET /shoes?size=42 HTTP/1.1
Host: shop.example
Accept: text/html
Cookie: session=…
```

HTTP/2 and 3 pack it more tightly, but they say the same.

---
^ The verbs
# What do you want to do?

| Verb | Means | Twice is fine? |
|---|---|---|
| GET | Show me | Yes |
| POST | Here is something new | No |
| PUT | Replace it with this | Yes |
| PATCH | Change this part | It depends |
| DELETE | Take it away | Yes |

---
^ The answer
# The first digit tells you whom to ask

:::cards style=glass cols=2
- check-circle | 2xx | All good
- signpost | 3xx | It lives somewhere else
- user | 4xx | You asked for something wrong
- fire | 5xx | We broke something
:::

---
^ See it yourself
# One command shows it all

:::terminal bash
$ curl -v https://shop.example/shoes
* Connected to shop.example port 443
* SSL connection using TLSv1.3
> GET /shoes HTTP/2
< HTTP/2 200
< cache-control: max-age=60
:::

---
^ When it breaks
# Look in this order

:::list style=number
- No name found: DNS, or a typo
- No connection: firewall, or the server is off
- Certificate error: expired, or the clock is wrong
- 502 or 504: the server in front works, the one behind doesn't
:::
