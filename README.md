# github-serif
TamperMonkey userscript to style GitHub like Claude

## Install

Install `scripts/github-serif.js` in Tampermonkey (e.g. via its
[jsDelivr URL](https://cdn.jsdelivr.net/gh/themarcocara/github-serif@main/scripts/github-serif.js)).

## Auto-updates

The script declares `@updateURL` / `@downloadURL` pointing at its jsDelivr
CDN URL on `main`. Tampermonkey periodically checks that URL and installs
newer versions automatically — no manual reinstall needed as long as this
repo stays public. Versioning follows semver; see
[CHANGELOG.md](./CHANGELOG.md).

jsDelivr caches branch-tracked files (like `@main`) for up to ~12-24 hours
by default, so a [GitHub Action](./.github/workflows/purge-jsdelivr-cache.yml)
purges the CDN cache for `scripts/github-serif.js` on every push to `main`
that touches it, keeping propagation fast without any manual step.
