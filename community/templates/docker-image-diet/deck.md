<!-- layout: center -->
^ Containers
# From 1.2 GB to 84 MB
An image diet in four steps
---
## Why size matters
- Every deploy and every scale-up waits for the pull
- More packages, more security alerts
- Storage and traffic cost money
---
## Before
```dockerfile Dockerfile {1|3|4}
FROM node:22
WORKDIR /app
COPY . .
RUN npm install && npm run build
CMD ["node", "dist/server.js"]
```
---
## After
```dockerfile Dockerfile {1|3|7|9-10}
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:22-alpine
WORKDIR /app
USER node
COPY --from=build /app ./
CMD ["node", "dist/server.js"]
```
---
## What each step saved
:::chart style=column
- Start | 1200
- Alpine | 410
- Two stages | 160
- Prune | 84
:::
Image size in MB. Measure your own with `docker images`.
---
## Take-home list
- [ ] Add a `.dockerignore`
- [ ] Copy the lock file before the source
- [ ] Build in one stage, run in another
- [ ] Don't run as root
