# Changelog

Versions follow [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`),
tracked in the `@version` header of `scripts/github-serif.js`. That header is
the single source of truth for the installed version — Tampermonkey reads it
directly from the jsDelivr CDN URL to decide whether an update is available.

- **MAJOR** — breaking changes to selectors/behavior that may require user action
- **MINOR** — new features (e.g. new UI elements, new GitHub page support)
- **PATCH** — bug fixes and small tweaks

## 4.3.2

- Fixed the sidebar-collapse state not carrying over between issues/PRs: if
  the pane was collapsed before navigating to a different issue via GitHub's
  SPA router, it now stays collapsed on the next one, and the toggle button's
  icon/title always match the pane's actual collapsed/expanded state instead
  of resetting to "expanded" on every navigation.

## 4.3.1

- Fixed the sidebar-collapse ("collapse side pane") toggle disappearing after
  navigating to a different issue/PR via GitHub's SPA router. It was mounted
  by `setupSidebar()`, which was never re-invoked from the `pushState`/
  `replaceState` navigation hook added in 4.2 — only `setup()` was, so the
  toggle (torn down as part of `_sticky`) never got recreated on client-side
  navigations. It previously only appeared on a hard page load.

## 4.3.0

- Added auto-update support via Tampermonkey's `@updateURL` / `@downloadURL`,
  pointing at the jsDelivr GitHub CDN URL of this script on `main`.
  Tampermonkey will periodically check that URL and install newer versions
  automatically.
- Added a GitHub Action that purges the jsDelivr cache for the script on
  every push to `main`, so updates propagate promptly despite jsDelivr's
  longer default cache TTL for branch-tracked files.
- Adopted semantic versioning going forward.

## 4.2

- Persistent MutationObserver + `pushState`/`replaceState`/`popstate`
  monkey-patching so the sticky comment box keeps working across GitHub's
  SPA navigations.

## 4.1 and earlier

- Dark mode fixes, button text contrast fixes, sticky comment box anchoring
  heuristics. See inline comments in `scripts/github-serif.js` for details.
