# Changelog

## 0.3.14 — 2026-12-25

- Comments for your team: click something on a slide and press Comment, or press Ctrl/⌘+Alt+M. Answer, resolve and reopen them in the panel. They are saved in the `.md` as lines that no slide shows, and share links and exports leave them out.

## 0.3.13 — 2026-12-25

- Charts and tables from a `.csv` file of your folder: `:::csv style=line file=../data/sales.csv`. They follow the file while you edit it. Click one and press Data to choose the file, columns and rows.
- Numbers such as `1,200`, `$5` or `1.200,50 €` are drawn at their real size, and long line charts show a few labels instead of all.

## 0.3.12 — 2026-12-25

- Paste cells from Excel or Google Sheets onto a slide: they become a table, or a chart with one click. Into a table that is there, they fill it in from the cell you clicked.
- Every page of a long table or code block can be gone to; before, a click on one in the middle went to the last.

## 0.3.10 — 2026-12-25

- Lists in lists: indent an item to put it below the one before, up to four levels.
- Column charts of `:::csv` blocks with their bars back, and different colours for four or five series.
- Small text and cards stay readable on a dark slide in a light deck, and the other way round.
- Cards and steps can go without an icon: `- | Title | Text`.

## 0.3.9 — 2026-12-25

- Edit on the slide: click a title, card, list point or table cell and type. Tab goes on to the next one, and past the last cell of a table to a new row.
- Tools beside what you click: colour, size (or pull a card's corner), icon, move, duplicate, add and delete, rows and columns of tables.
- Charts, code and formulas open their Markdown right beside them.
- New card styles for testimonials, `quote` and `quoteLines`. Cards can differ in colour and size: `{color=accent h=2}` at the end of a row; table columns in width: `| Item {w=2} |`.
- Deleting or duplicating a formula, Mermaid diagram or CSV block now takes all of its lines.

## 0.3.8 — 2026-12-24

- The pages of a long slide can be dragged one by one, and each can have its own transition. They then become slides of their own in the Markdown; Undo takes it back.
- Smoother transitions: the slide that leaves stays until the next one is in, and going back plays them the other way round.
- A numbered list that continues on the next slide goes on counting.

## 0.3.7 — 2026-12-24

- Drag the pages along the bottom left or right to arrange your slides, or use Alt+← →. The Markdown follows, and Undo takes it back.
- "Pages" in the status bar switches between one slide with its pages and all slides below each other, where slides can be moved up and down.
- Slides glide, grow and fade into place when they are moved, added or shown differently.

## 0.3.6 — 2026-12-24

- An md2slides icon in the sidebar lists the file you are editing, your slide decks and your other Markdown files. Click one to open it as slides; its buttons open the Markdown or present it.
- The "Open as Slides" button at the top right of a Markdown file has its own icon, comes first and shows for every Markdown file.
- Suggestions while you type, from a few loose letters: `tmln` finds a timeline, `:::flow style=ppl` finds pipeline, and `API -> postg` in a diagram finds PostgreSQL.
- Click a box of a checklist on a slide to tick it, also while presenting. The `[x]` is saved in the Markdown.
- Links on slides open while presenting.
- The slides panel has previous and next buttons, a slide size and full screen in one bar.

## 0.3.5 — 2026-12-24

- The slides panel no longer has its own Markdown boxes. "Edit in Markdown" on a slide or component puts the cursor at that line in the text editor, so there is one place to edit the text.
- Colours in architecture diagrams: names, boxes, logos, arrows and labels each have their own.

## 0.3.0 — 2026-12-23

- Redesigned editor with clearer buttons, larger text and simpler panels.
- Long lines wrap in the Markdown editor, and you can drag the divider between text and slides.
- A strip of slide thumbnails to jump between slides.
- Undo after deleting or moving slides and components.
- Fixed a crash on some speaker notes while typing.

## 0.2.0 — 2026-10-11

- Syntax highlighting for md2slides directives, blocks, kickers and column breaks in Markdown files.
- Inline color previews and a color picker for hex and RGB values in decks.
- Completions for block types and styles, layouts, transitions, animations and directives.
- 73 community templates, including 67 single-slide layouts for developer, AWS/cloud, client, planning and pitch decks.
- New blocks from the md2slides engine: math (KaTeX), CSV tables and charts, animated counters and text animations.
- More reliable webview: clearer load errors, tighter content-security policy and sturdier Wasm loading.
- Rebranded to md2slides.

## 0.1.0

- First release: open Markdown decks as slides beside the editor, or with "Open With… → md2slides Slides".
- Live two-way sync with the text editor; the preview follows the cursor and "jump to source" moves it.
- Components view: drag slides and components to reorder them, edit raw Markdown in place.
- Customize panel (theme, fonts, layout, motion) and full presenter mode.
- Suggests opening Markdown decks as slides when they are opened (`slidewise.suggestOnOpen`).
