# bjarkebjarke.dk

Personal site and project list for [BjarkeBjarke.dk](https://bjarkebjarke.dk), served by GitHub Pages
from the root of the `main` branch.

## DNS

Point the domain at GitHub Pages:

- Apex `bjarkebjarke.dk`: `A` records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
  (optionally `AAAA` `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`)
- `www`: `CNAME` to `bondo.github.io`

Then enable "Enforce HTTPS" under Settings → Pages.

## Tests

Browser tests (Playwright) check language selection and the DA/EN toggle, that every Danish text has an
English counterpart, the project links, and that the page never scrolls sideways on narrow screens.
They run in GitHub Actions on every push to `main` and every pull request.

```sh
npm ci
npx playwright install chromium   # first time only
npm test
```
