<!-- layout: custom:squared-paper-page -->
^ TypeScript, lesson 7
# What is this <T>?
A blank that is filled in later. Nothing more.

---
<!-- layout: custom:squared-paper-page -->
^ the problem
# “any” forgets everything
```ts
function first(list: any[]): any {
  return list[0];
}

const user = first(users);
user.naem; // no error
```
:::cards
- What goes in | A list of users
- What comes out | Something. Who knows?
:::

---
<!-- layout: custom:squared-paper-page -->
^ the idea
# Give the type a name
```ts
function first<T>(
  list: T[],
): T | undefined {
  return list[0];
}

const user = first(users);
// User | undefined
```
:::cards
- T is a blank | The same one, three times
- You don't fill it in | TypeScript reads it from the list
:::

---
<!-- layout: custom:squared-paper-page -->
^ a rule for the blank
# “It must at least have an id”
```ts
function byId<T extends { id: string }>(
  list: T[],
  id: string,
) {
  return list.find((x) => x.id === id);
}
```
:::cards
- extends | “at least this”
- Inside | You may use x.id
- Outside | You still get the full type
:::

---
<!-- layout: custom:squared-paper-page -->
^ two blanks
# A key that really exists
```ts
function get<T, K extends keyof T>(
  thing: T,
  key: K,
): T[K] {
  return thing[key];
}

get(user, "email"); // string
get(user, "emial"); // error
```
:::cards
- keyof T | All of its keys
- T[K] | The type behind that key
:::

---
<!-- layout: custom:squared-paper-page -->
^ you know these
# They were generics all along
:::cards
- Promise<User> | A user, later
- Partial<User> | A user with some fields missing
- Pick<User, "id"> | Only the field you name
- Map<string, User> | From a name to a user
- Array<User> | The long way to write User[]
:::

---
<!-- layout: custom:squared-paper-page -->
^ and when not
# If T is there once, delete it
A blank connects two things. With only one place there is nothing to connect.
```ts
// pointless
function log<T>(x: T): void {}

// the same, and easier
function log(x: unknown): void {}
```
:::cards
- Count the T | Twice or more, or not at all
- Give it a name | TItem says more than U
:::
