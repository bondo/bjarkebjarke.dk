# CLAUDE.md: how to work on bjarkebjarke.dk

Personal site for BjarkeBjarke.dk: one static page listing the owner's projects, in Danish and English.
Hosted for free on GitHub Pages. There is no build step, framework or bundler, and the site should stay that way
unless the owner asks for one.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The whole site: markup, CSS and a little inline JavaScript. |
| `CNAME` | `bjarkebjarke.dk`, the custom domain for GitHub Pages. Do not change or remove it. |
| `.nojekyll` | Tells Pages to serve files as they are. Keep it. |
| `README.md` | Public readme: what the site is, DNS setup, how to run the tests. |
| `tests/` | Playwright tests (`language.spec.js`, `content.spec.js`, `dependabot.spec.js`). |
| `playwright.config.js` | Serves the repo root with `python3 -m http.server 4173` and runs the tests in Chromium. |
| `package.json`, `package-lock.json` | The test dependency (`@playwright/test`) and the `npm test` script. |
| `.gitignore` | Keeps `node_modules/`, `test-results/` and `playwright-report/` out of git. |
| `.github/workflows/test.yml` | Runs `npm test` on every pull request and on pushes to `main`. |
| `.github/dependabot.yml` | Weekly Dependabot updates for npm and GitHub Actions, one grouped PR per ecosystem. |

Pages publishes the root of `main`. **Everything committed is public on the site**, tests and this file included,
so never commit secrets, private notes or personal details beyond what the page already shows.

DNS is managed at the registrar, not in this repo. `README.md` has the full record list (including the optional `AAAA`
records); keep it there rather than copying it here.

## Workflow

- Work on a branch. Do not push to `main`, and do not force-push.
- An implementer subagent makes the change, not the main session. The main session coordinates: it briefs the
  implementer, then has the change reviewed.
- An independent reviewer subagent reviews every change before the pull request goes to the owner. Give it a fresh
  context: the pull request goal and the diff (`git fetch origin +refs/heads/main:refs/remotes/origin/main`, then
  `git diff origin/main...HEAD`), not the implementer's reasoning or conclusions. If `git diff` reports no merge base
  (shallow clone), deepen the fetch first:
  `git fetch --depth 50 origin +refs/heads/main:refs/remotes/origin/main +refs/heads/<branch>:refs/remotes/origin/<branch>`.
  The reviewer only reports findings; it does not edit or push.
- The implementer fixes the findings, then a fresh reviewer reviews again. Repeat until no finding is above nit level.
  After 3 rounds with findings still above nit, stop and take the remaining findings to the owner.
- The agent opens the pull request itself (only `gh api` REST works here, not `gh pr`). The owner never has to open one:
  `gh api repos/bondo/bjarkebjarke.dk/pulls -X POST -f title=... -f head=<branch> -f base=main -F body=@<file>`.
  Write the Markdown body to a temp file outside the repo and pass it with `-F body=@<file>`.
- The pull request description says what changed and why, and how it was tested and reviewed.
- Wait for CI to pass on the pull request's head commit before handing it over. Check it with
  `gh api repos/bondo/bjarkebjarke.dk/commits/<sha>/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'`
  CI passes only when there is at least one run named `test` and every run is `completed success`. An empty list does
  not pass; while any run is not `completed`, wait and check again. If CI fails, fix it (test-first) and check again.
- Hand the owner the pull request link. The owner merges it; agents never merge.
- One concern per pull request.
- Prerequisites: Node 22 (what CI uses) and `python3` (the test web server).
- Run the tests before pushing: `npm ci`, then `npx playwright install chromium` (first time only; on a fresh Linux
  machine add `--with-deps`), then `npm test`.
  CI must be green before a pull request is ready.
- `node_modules/`, `test-results/` and `playwright-report/` are git-ignored. Never commit them.
- `@playwright/test` is pinned to an exact version. Change it only on purpose, and update `package-lock.json` with it.
- Dependabot opens weekly update pull requests for npm and GitHub Actions; the owner merges them once CI passes.

## Tests

- Fix a bug by first adding a test that fails for the right reason, then the fix. Commit the failing test first.
- Every new behaviour gets a test, including the negative cases (bad input, blocked storage, JavaScript off).
- After writing a test, break the page on purpose once, locally, and confirm the test fails. Revert
  the break before committing: everything committed goes live. A test that cannot fail is useless.
- Do not skip, weaken or delete a test to get green. If a test is wrong, say so in the pull request.
- Fonts differ between machines: `system-ui` is Inter in some environments and DejaVu Sans on the Ubuntu CI runner.
  Layout tests therefore run with the default font and with wide fallbacks (DejaVu Sans, monospace). A layout that only
  fits in one font is a bug.

## Content and language

- Every visible text exists in both Danish and English, as sibling elements with `lang="da"` and `lang="en"`:
  `<p lang="da">…</p><p lang="en">…</p>`, or `<span>`s inside links and headings. CSS hides the language not chosen.
  Names that are the same in both languages (project names, tech tags, domain names) are written once without `lang`.
- Do not put `lang` on elements that must always be visible, such as the DA/EN buttons: the hiding rule would hide them.
- Language choice, in order: `?lang=da|en`, then the visitor's saved choice (`localStorage` key `lang`), then the browser
  language (Danish for `da`, `nb`, `nn`, `no`, `sv`, otherwise English). Without JavaScript the page is Danish.
  All `localStorage` access is wrapped in `try`/`catch`; the page must work when storage is blocked.
- Write the Danish yourself in natural Danish; do not leave English placeholders. Have the owner check new Danish text.
- Never invent what a project does. Read its repository (README, manifests, code) or ask the owner.

## Projects

Listed in this order, unless the owner changes it:

1. **Tally**: https://tally.bjarkebjarke.dk, source https://github.com/bondo/tally. Shared household lists for Android,
   in English and Danish. Kotlin, Jetpack Compose, Firebase.
2. **Dungeons and Diagrams**: https://dnd.bjarkebjarke.dk, source https://github.com/bondo/dnd-rs. A Rust version of the
   Dungeons and Diagrams logic puzzle with its own level generator and solver; web, desktop and Android builds. Rust, Bevy,
   WebAssembly.

Each project is one `<li>` card in `main ul`: an `<h3>` with the name (linked to the live site when there is one), a
description in both languages, a `.tags` row and a `.links` row. Add new projects by copying an existing card, add their
links to the "projects link to the right places" test, and ask the owner where in the order they go.

## Design rules

- Colours are CSS custom properties on `:root`, redefined under `@media (prefers-color-scheme: dark)`. Use the tokens,
  not literal colours, and check both light and dark mode.
- 16px side gutter; the page must never scroll sideways, from 320px phones up. The heading scales with the viewport
  so "BjarkeBjarke.dk" fits in the widest fonts.
- All links in the page content are absolute `https://` URLs.
- No external scripts, fonts or trackers. Keep everything inline in `index.html` unless the owner asks otherwise.
- When you change how the page looks, take screenshots at phone and desktop width in both languages and show them
  to the owner directly. Save them outside the repo (a temp or scratch directory) and never commit them.
