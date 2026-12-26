^ Developer setup
# From clone to running in one command
No more “ask Sam, it works on Sam's laptop”

---
^ Before
# What a new colleague does today

:::timeline style=v
- 9:00 | Install Postgres. The wrong version, it turns out
- 10:30 | Install Redis, and find out it was optional
- 13:00 | Copy a .env file from a chat message
- 15:00 | Ask for test data. “I'll send you a dump”
- Tomorrow | First commit?
:::

---
^ After
# One file describes it all

```yaml compose.yaml {2-3|5-7|8-9}
services:
  app:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://dev:dev@db:5432/shop
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:17
```

---
^ The part most people forget
# “Started” is not “ready”

```yaml compose.yaml {4-7}
  db:
    image: postgres:17
    environment: { POSTGRES_USER: dev, POSTGRES_PASSWORD: dev, POSTGRES_DB: shop }
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U dev -d shop"]
      interval: 2s
      retries: 20
```

The app starts when the database answers, not when its box is open.

---
^ Not an empty shop
# Data in it from the first start

```yaml compose.yaml {4-5}
  db:
    image: postgres:17
    volumes:
      - data:/var/lib/postgresql/data
      - ./seed:/docker-entrypoint-initdb.d
volumes: { data: {} }
```

> [!TIP] The files in the seed folder run once, when the volume is still empty.

---
^ Save, and see it
# Keep the fast feedback

```yaml compose.yaml {3-8}
  app:
    build: .
    develop:
      watch:
        - { action: sync, path: ./src, target: /app/src }
        - { action: rebuild, path: package.json }
```

:::terminal zsh
$ docker compose up --watch
:::

---
^ For the README
# Four commands are enough

| I want to | Type |
|---|---|
| Start everything | docker compose up --watch |
| Look into the database | docker compose exec db psql -U dev shop |
| Read one log | docker compose logs -f app |
| Delete my data, start from zero | docker compose down -v |

---
^ Done when
# The test: somebody new, a clean laptop

:::list style=check
- Only Docker and Git are installed by hand
- No password for a real system is needed
- The page opens with data in it
- It works again after a restart
:::
