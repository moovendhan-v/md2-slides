<!-- layout: center -->
^ Codebase migration
# JavaScript to TypeScript, file by file
While features keep shipping
---
## What we hope to gain
:::stats style=boxed
- 38% | Of last year's bugs were type errors
- 0 | Days of feature freeze
- 412 | Files to move
:::
---
## Day one: change nothing
```json tsconfig.json {3|4|5}
{
  "compilerOptions": {
    "allowJs": true,
    "checkJs": false,
    "strict": true,
    "noEmit": true
  }
}
```
Old files stay as they are. New files are strict from the start.
---
## Start at the leaves
```mermaid
flowchart BT
  U[1. Helpers] --> A[2. API client]
  U --> M[2. Data models]
  A --> S[3. State]
  M --> S
  S --> P[4. Pages]
```
---
## Meet unknown, avoid any
```ts parse.ts {2|5-6}
// any turns checking off
const a: any = JSON.parse(text);

// unknown makes you check first
const u: unknown = JSON.parse(text);
if (isOrder(u)) ship(u.id);
```
---
## Progress
:::chart style=rings
- Files | 64
- Strict files | 51
- Public functions typed | 88
:::
