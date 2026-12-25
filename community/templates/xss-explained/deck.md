<!-- layout: center; titleSize: 7 -->
^ Cross-site scripting
# When a comment runs code
And how to make sure that it stays a comment

---
^ The mistake
# Text is put into the page as HTML

```js comments.js {2}
for (const c of comments) {
  list.innerHTML += "<li>" + c.text + "</li>";
}
```

> [!DANGER] The browser can't tell your code from a visitor's. If the text brings code along, it can run for everyone who reads it.

---
^ What it can do
# Everything you can do there

:::cards style=outline cols=3
- user | Act as you | Send, buy, delete
- eye | Read along | What is on the page, and what you type
- paint-brush | Change the page | A false login form
:::

---
^ Three ways in
# Where does the text come from?

| Kind | The text comes from |
|---|---|
| Stored | The database: a comment, a name, a file name |
| Reflected | The address: “You searched for …” |
| In the browser | Your own script, which reads the address |

---
^ The fix
# Say that it is text

```js safe.js {3}
for (const c of comments) {
  const li = document.createElement("li");
  li.textContent = c.text;
  list.append(li);
}
```

> [!SUCCESS] React, Vue and Svelte do this for you, until you ask them not to.

---
^ Search for these
# The doors that stay open

:::list style=dot
- `innerHTML` and `insertAdjacentHTML`
- `dangerouslySetInnerHTML` and `v-html`
- Links whose address comes from a user
- Markdown that lets HTML through. Clean it first
:::

---
^ A second wall
# If one gets through anyway

:::cards style=numbered cols=3
- shield | A strict CSP | Only scripts you named may run
- cookie | HttpOnly cookies | A script can't read the session
- broom | A known cleaner | Never your own regex
:::
