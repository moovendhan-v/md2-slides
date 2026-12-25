<!-- layout: custom:man-page -->
^ copy your notes into the right folder
# tidy
Reads every note, looks at its first line, and moves it to where you would have put it. Nothing is ever deleted.
```sh
tidy [--dry-run] [--undo] <folder>
```
:::cards
- --dry-run | Say what would move, and move nothing
- --undo | Put the last run back
- --ask | Stop at notes that fit two folders
- --quiet | Only speak when something is wrong
:::
