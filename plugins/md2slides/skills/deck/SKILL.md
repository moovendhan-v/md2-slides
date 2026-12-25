---
name: deck
description: Create or improve a slide deck as an md2slides Markdown file in the user's project. Use when the user asks for slides, a deck, a presentation, a pitch, a talk or a review in Markdown or md2slides, or wants an existing md2slides deck changed. Not for PowerPoint, Google Slides or Keynote files.
---

# Write a deck with md2slides

A deck is one `.md` file. Slides are separated by `---`. The md2slides tools check it and write it into the user's project.

## A new deck

1. Work out what the deck is for, who will see it and how long it should be. If the user didn't say, assume 6 to 8 slides and tell them so; don't stop to ask.
2. If the deck is about this project, read the files it is about first. Use only numbers and facts you found there or the user gave you. Where one is missing, write a clear placeholder such as `[revenue]` and list the placeholders at the end.
3. Call `get_syntax` once. Then call `search_library` with the topic: it lists the decks, layouts and blocks that fit. Read the one or two you want with `get_example`, and write your own content into them.
4. Write the deck and save it with `create_deck`, in the folder where the project keeps its decks, or `decks/` if there is none.
5. If problems are reported, fix them with `update_deck` until there are none.
6. Call `preview_link` with the path unless the last result already had a link. Tell the user the file's path, the link, and anything they need to fill in.

If `create_deck` says the file exists, choose another name or ask. Set `overwrite` only when the user wants that file replaced.

## An existing deck

Call `read_deck` first. Change what was asked and keep the rest as it is, front matter and speaker notes included. Save the whole file with `update_deck`.

## Good slides

- One idea per slide, and a title that says it: "Deploys are 42% faster", not "Deploy metrics".
- Pick the block that fits: numbers as `:::stats`, dates as `:::timeline`, steps as `:::flow`, options side by side with `|||`, systems as an `arch` diagram.
- At most five short bullets. Put details in `Note:`, where only the presenter sees them.
- Vary the slides. Not every slide is a list of bullets.
- Set the look once in the front matter. Give single slides their own colours only for a reason.
- One word gives a deck a whole design: `style: blueprint` (or notebook, loud, magazine, console, circle, neon, band, aurora, frame, waves, peaks, skyline, halftone, tape, contour, circuit, confetti, sunrise, tiles, stripes, honeycomb, pixels, terrazzo, orbit, stage, ticket, gingham, metro, bricks, leaves, ledger). Pick one that fits the topic, and give it its own `bgColor`, `textColor`, `accent` and `headingFont`.
