<!-- layout: center; titleSize: 7 -->
^ Twenty minutes, in pairs
# Red, green, tidy
We write a leap year function. The test always comes first

---
^ The rhythm
# Round and round

:::flow style=cycle
- x-circle | Red | a test that fails
- check-circle | Green | the simplest code
- broom | Tidy | make it nice
:::

---
^ Round 1
# The simplest thing that can work

```ts leap.test.ts
test("2023 is an ordinary year", () => {
  expect(isLeap(2023)).toBe(false);
});
```

```ts leap.ts
export const isLeap = (year: number) => false;
```

Note: People laugh here. That is good: it is allowed to be this simple.

---
^ Round 2
# The next test forces us to think

```ts leap.test.ts
test("2024 is a leap year", () => {
  expect(isLeap(2024)).toBe(true);
});
```

```ts leap.ts
export const isLeap = (year: number) => year % 4 === 0;
```

---
^ Rounds 3 and 4
# The two rules people forget

```ts leap.test.ts
test("1900 was not", () => expect(isLeap(1900)).toBe(false));
test("2000 was", () => expect(isLeap(2000)).toBe(true));
```

```ts leap.ts
export const isLeap = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
```

---
<!-- layout: custom:test-runner -->
^ npm test leap
# Four tests tell the whole story
Nobody has to read the rule to understand it.
:::cards
- check | 2023 is an ordinary year | round 1
- check | 2024 is a leap year | round 2
- check | 1900 was not | round 3
- check | 2000 was | round 4
:::

---
^ Talk about it
# How did that feel?

:::cards style=outline cols=3
- smiley | What was easier? | Knowing when you are done
- smiley-meh | What was odd? | Writing code that is wrong on purpose
- arrow-right | Where next? | The next bug: test first, then fix
:::
