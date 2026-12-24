---
name: architecture
description: Draw an architecture diagram of a system or of this codebase as an md2slides slide, with product logos, boxes and arrows. Use when the user asks for an architecture, system, stack, infrastructure or cloud diagram to show or present.
---

# Draw an architecture diagram

The diagram is an `arch` block in an md2slides deck. Positions are worked out by md2slides, so write only what exists and what talks to what.

1. If it is about this project, find the real parts before drawing: dependency files, Docker and compose files, infrastructure code, CI workflows, and the names (not the values) of environment variables. Draw only what you found. Never copy secrets, tokens or internal hostnames into the diagram.
2. Call `get_syntax` and read "Architecture diagrams".
3. Write it. Example:

   ```arch
   User => Next.js: HTTPS
   Vercel {
     Next.js | frontend
     Hono | api routes
   }
   Next.js => Hono: fetch
   Hono => Neon: SQL
   GitHub Actions --> Vercel: deploy
   ```

   - `=>` is the main path, `->` any other call, `-->` something that runs in the background or at deploy time, `<->` both ways.
   - Labels say what happens, such as `payments`, `SQL` or `sessions`. Don't use environment variable names as labels.
   - Keep it to about 12 things, with labels of one to three words. For a bigger system, make an overview slide and one slide per part.
4. Save it with `create_deck` as `decks/architecture.md` with a title that says what the picture shows, or add it to the deck the user named with `read_deck` and `update_deck`. Fix every problem that is reported.
5. Give the user the file's path and the preview link. Say which parts you concluded rather than read, so they can check them.
