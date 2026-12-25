<!-- layout: center; titleSize: 6.5 -->
^ No experience needed
# “But it works on my computer”
Then let's send them your computer

---
^ The idea
# A box with everything inside

:::cards style=numbered cols=3
- file-text | Recipe | A Dockerfile. Text, you can read it
- package | Image | The finished box. It never changes
- play | Container | A running copy of it. Start as many as you like
:::

One recipe, one image, a hundred containers.

---
^ Your first recipe
# Seven lines are enough

```dockerfile Dockerfile {1|2-5|6-7}
FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

---
^ Start it
# Build once, run anywhere

:::terminal bash
$ docker build -t shop .
=> naming to docker.io/library/shop
$ docker run --rm -p 8080:3000 shop
Listening on 3000
:::

> [!NOTE] 8080 is the door on your side, 3000 the one inside.

---
<!-- layout: custom:nested-layers -->
^ What is inside?
# Less than you think
It is no whole computer. The core of the system is shared with the others.
:::cards
- Your machine | one kernel for everybody
- The container | its own files, its own network
- Node.js | from the first line of the recipe
- Your app | the only part you wrote
:::

---
^ What is lost
# When it goes, its files go too

```bash keep.sh {2}
docker run --rm -p 5432:5432 \
  -v shop-data:/var/lib/postgresql/data \
  --env-file .env postgres:17
```

> [!WARNING] Without the second line, your database is empty tomorrow.

---
^ Before you share it
# A short list

:::list style=check
- A `.dockerignore`, so that secrets and `node_modules` stay out
- A version in `FROM`, never just “latest”
- It doesn't run as root
- One job for each container
:::
