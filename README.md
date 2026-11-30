# bjarkebjarke.dk

Placeholder front page for [BjarkeBjarke.dk](https://bjarkebjarke.dk), served by GitHub Pages
from the root of the `gh-pages` branch.

## DNS

Point the domain at GitHub Pages:

- Apex `bjarkebjarke.dk`: `A` records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
  (optionally `AAAA` `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`)
- `www`: `CNAME` to `bondo.github.io`

Then enable "Enforce HTTPS" under Settings → Pages.
