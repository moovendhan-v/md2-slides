^ Faster feedback
# From 18 minutes to four
Our build, one change at a time

---
^ Why bother?
# Nobody waits 18 minutes

:::cards style=iconLeft cols=2
- coffee | You start something else | And come back an hour later
- stack | Changes get bigger | One run for five things
- git-merge | Merging becomes a queue | Everybody at 4 p.m.
- skip-forward | “It's only a small fix” | So it is merged without a check
:::

---
^ Look first
# Where do the minutes go?

:::chart style=bar
- Browser tests | 8
- Install packages | 4
- Build | 3
- Unit tests | 2
- Lint and types | 1
:::

Example numbers. Yours are in the list of steps of any run.

---
^ Change 1
# Install once, not every time

```yaml ci.yml {3-5}
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
      cache: npm
  - run: npm ci
```

---
^ Change 2
# Side by side, not in a row

```yaml ci.yml {3-5|9}
  browser-tests:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        part: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npx playwright install --with-deps chromium
      - run: npx playwright test --shard=${{ matrix.part }}/4
```

---
^ Change 3
# Stop what nobody needs any more

```yaml ci.yml {3}
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

You push again, and the run for the old commit ends.

---
^ Change 4
# Skip what can't break

```yaml ci.yml {3}
on:
  pull_request:
    paths-ignore: ["docs/**", "**.md"]
```

> [!WARNING] If this check is required for merging, a skipped run stays “pending”. Then skip inside a job instead.

---
^ The result
# What each change brought

:::chart style=column
- Before | 18
- Cache | 15
- In parallel | 6
- One build for all | 4
:::

---
^ Keep it that way
# A budget for the build

:::list style=check
- Everything over five minutes is a bug
- Set timeout-minutes on each job
- Slow, rare tests run at night
- Look at the numbers once a month
:::
