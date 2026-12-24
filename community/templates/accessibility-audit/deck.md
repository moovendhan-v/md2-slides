<!-- layout: center -->
^ Audit results
# Can everyone use our shop?
Tested with a keyboard, a screen reader and 200% zoom
---
## Who we lock out today
:::cards style=iconLeft cols=1
- keyboard | Keyboard users | Cannot leave the date picker
- ear | Screen reader users | Hear “button, button, button”
- eye | People with low vision | Cannot read grey text on white
:::
---
## What we found
:::chart style=donut 41
- Blocks a purchase | 6
- Serious | 14
- Moderate | 13
- Minor | 8
:::
---
## Two fixes that help most
```html before.html
<div class="btn" onclick="pay()"><svg></svg></div>
<input placeholder="Email">
```
```html after.html
<button type="button" onclick="pay()" aria-label="Pay now"><svg></svg></button>
<label for="email">Email</label> <input id="email" type="email">
```
---
## Order of work
| When | What | Why first |
|---|---|---|
| This week | Buttons and labels | People cannot pay without them |
| This month | Contrast and focus rings | Small change, every page |
| Next | Date picker | Needs a new component |
---
## Try it yourself in two minutes
1. Put your mouse in a drawer
2. Buy something using only Tab, Enter and Space
3. Write down where you got lost
