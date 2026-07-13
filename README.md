# github-serif
TamperMonkey userscript to style GitHub like Claude

## Install

Install `scripts/github-serif.js` in Tampermonkey (e.g. via the raw GitHub
URL for that file).

## Auto-updates

The script declares `@updateURL` / `@downloadURL` pointing at its own raw
GitHub URL on `main`. Tampermonkey periodically checks that URL and
installs newer versions automatically — no manual reinstall needed as long
as this repo stays public. Versioning follows semver; see
[CHANGELOG.md](./CHANGELOG.md).
