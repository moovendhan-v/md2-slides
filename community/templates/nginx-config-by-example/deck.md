^ nginx
# Eight snippets, most of your config
Copy, understand, change

---
^ How to read it
# Boxes in boxes

```nginx nginx.conf {2|4}
http {
    server {
        server_name shop.example;
        location /api/ {
            # what happens for this path
        }
    }
}
```

First the name picks a server, then the path picks a location.

---
^ A single page app
# Unknown paths get the index page

```nginx {4}
server {
    root /var/www/shop;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Without that line, a reload on /cart is a 404.

---
^ In front of your app
# Tell it who is really asking

```nginx {2|3-5}
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

---
^ The classic
# One slash, a different address

| proxy_pass in location /api/ | /api/users arrives as |
|---|---|
| http://app:3000 | /api/users |
| http://app:3000/ | /users |

With a path at the end, even just a slash, the matched part is replaced.

---
^ Live updates
# WebSockets need three more lines

```nginx {3-5}
location /live {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

---
^ Too many attempts
# Slow down whoever tries passwords

```nginx {1|4}
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;

location = /login {
    limit_req zone=login burst=3 nodelay;
    proxy_pass http://127.0.0.1:3000;
}
```

The first line belongs into http, next to the servers.

---
^ Every single time
# Test, then reload

:::terminal bash
$ nginx -t
nginx: configuration file /etc/nginx/nginx.conf test is successful
$ nginx -s reload
:::

A reload lets open requests finish. If you skip the test, a missing semicolon waits for the next restart.
