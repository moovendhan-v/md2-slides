<!-- layout: custom:code-with-notes -->
^ src/retry.ts
# Try again, but politely
```ts
export async function retry<T>(
  run: () => Promise<T>,
  tries = 4,               // (1)
): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await run();
    } catch (error) {
      if (n >= tries) throw error;       // (2)
      const wait = 100 * 2 ** n;         // (3)
      await sleep(wait * Math.random()); // (4)
    }
  }
}
```
:::cards
- A limit | Four tries, then it is a real problem
- Never swallow it | The caller sees the last error
- Wait longer each time | 200, 400, 800 milliseconds
- Add some luck | So clients don't all return at once
:::
