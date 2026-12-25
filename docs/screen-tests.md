# Screen tests

They open the built app and the React package in a real browser, use them, and compare what they see with the pictures in `e2e/screens`. If something moved, vanished or changed colour, they fail, and no package is published.

Covered: the list of decks, pasting cells of a spreadsheet, the editor (also on a phone), the design panel, brand kit, draft recovery, committing, presenting, a phone as the remote (against the real relay), slides in a share link, and the React package in both themes. They also check that no button is cut off at five window widths and that no page has an error.

GitHub is a stand-in (`e2e/support.ts`) and nothing loads from the internet, so results don't depend on either.

## Run them

```bash
npm run test:screens:build
```

```bash
npm run test:screens
```

The first command is needed again after changing the app. When a test fails, `npx playwright show-report` shows the expected picture, the new one and the difference. On GitHub, download `screen-test-report` from the failed run.

## When you changed the look on purpose

Actions → **Update screen test pictures** → Run workflow, on your branch. It commits the new pictures, and the pull request shows old and new side by side. Pictures are taken on Linux; ones taken on a Mac or Windows won't match.

## Protect the website

Cloudflare deploys the website on every push to `main`, whatever the tests say. To make sure nothing reaches `main` with a failing test: repository Settings → Rules → New branch ruleset → target `main` → **Require status checks to pass** → add `screens`.
