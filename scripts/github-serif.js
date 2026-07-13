// ==UserScript==
// @name         GitHub Serif – Claude Style
// @namespace    https://tampermonkey.net/
// @version      4.3.2
// @description  Claude-like serif fonts, warm background (light & dark), warm accents, sticky comment box
// @author       Claude
// @match        https://github.com/*
// @grant        GM_addStyle
// @run-at       document-start
// @supportURL   https://github.com/themarcocara/github-serif/issues
// @homepageURL  https://github.com/themarcocara/github-serif
// @updateURL    https://cdn.jsdelivr.net/gh/themarcocara/github-serif@main/scripts/github-serif.js
// @downloadURL  https://cdn.jsdelivr.net/gh/themarcocara/github-serif@main/scripts/github-serif.js
// ==/UserScript==

(function () {
  'use strict';

  // ══════════════════════════════════════════════════════════════════════════
  // v4 ROOT-CAUSE FIXES
  //
  // BUG 1 — Dark mode never activated:
  //   v3 had a bare `html` selector in the light block. This matched every
  //   page including dark-mode ones. The dark @media block had LOWER
  //   specificity than the light block's `html[…][…]` rules, so light always
  //   won even when the OS is in dark mode.
  //   FIX: Remove bare `html` from the light block. Add the SAME high-
  //   specificity selectors (including [data-light-theme]) to the dark @media
  //   block, placed AFTER the light rules. With equal specificity + !important
  //   the last-in-source-order rule wins → dark @media wins when it matches.
  //
  // BUG 2 — Button text invisible in dark mode:
  //   Missing --color-btn-text / --btnColor-default-fg and friends.
  //   FIX: Add full button token set to dark palette.
  //
  // BUG 3 — Sticky comment box not anchoring:
  //   Walk-up heuristic grabbed shallow wrappers. On mobile there is no
  //   .Layout-main so reposition() fell back to body width — fine — but the
  //   wrapper it found was an interim div, not the real form root.
  //   FIX: Use the LAST textarea on the page (new-comment is always last),
  //   walk up to the nearest FORM, then one more level for visual padding.
  //   Also: full-width fallback when no sidebar column exists.
  //
  // BUG 4 — Sticky comment box not activating on SPA navigation (v4.2):
  //   Navigating from the issue list to an issue via GitHub's client-side
  //   router tears down and reconnects the MutationObserver, creating a gap
  //   where the comment-form DOM mutations are missed.
  //   FIX: Keep the MutationObserver persistent (never disconnect it).
  //   Add history.pushState / replaceState monkey-patching + popstate
  //   listener to reliably detect SPA navigations.
  //
  // BUG 5 — Sidebar-collapse toggle disappears after SPA navigation (v4.3.1):
  //   setupSidebar() (which mounts .cs-sidebar-toggle) was only bound to
  //   DOMContentLoaded/turbo:load/turbo:render/pjax:end, never to the
  //   pushState/replaceState hook added for BUG 4. Navigating issue-to-issue
  //   fires that hook's onUrlChange(), which calls setup() → teardown(),
  //   removing the toggle (it lives inside _sticky) — but setupSidebar()
  //   never re-ran to recreate it, so the button only ever showed up on the
  //   initial page load.
  //   FIX: Call setupSidebar() from onUrlChange() alongside setup().
  //
  // BUG 6 — Sidebar-collapse state not preserved across SPA navigation (v4.3.2):
  //   Each SPA navigation tears down and recreates the toggle + wrapper, and
  //   the new toggle was always built in the "expanded" visual state
  //   regardless of the module-level _sidebarState preference, so a
  //   collapsed pane would render expanded (with a stale button icon) on
  //   the next issue until clicked again.
  //   FIX: Apply _sidebarState to the wrapper/button immediately on mount
  //   (renderToggle()), so a collapsed preference carries over to the next
  //   issue and the button always reflects the pane's actual state.
  // ══════════════════════════════════════════════════════════════════════════

  GM_addStyle(/*css*/`

    /* ── Font & size tokens ─────────────────────────────────────────────── */
    :root {
      --cs-serif : "Lora", Georgia, "Times New Roman", Times, serif;
      --cs-mono  : ui-monospace, SFMono-Regular, "SF Mono", Menlo,
                   Consolas, "Liberation Mono", monospace;
      --cs-2xs  : 11px;  --cs-xs  : 12px;  --cs-sm : 13px;
      --cs-base : 16px;  --cs-md  : 18px;  --cs-lg : 21px;
      --cs-xl   : 25px;  --cs-2xl : 30px;  --cs-3xl: 36px;
      --fontStack-sansSerif : var(--cs-serif) !important;
      --fontStack-system    : var(--cs-serif) !important;
      --fontStack-monospace : var(--cs-mono)  !important;
    }


    /* ════════════════════════════════════════════════════════════════════
       LIGHT PALETTE
       Only explicit selectors — no bare html (that was the v3 dark-mode
       bug: bare html matched dark pages and light always won).
    ════════════════════════════════════════════════════════════════════ */

    html[data-color-mode="light"],
    html[data-color-mode="auto"][data-light-theme] {
      /* canvas */
      --color-canvas-default          : #faf7f2 !important;
      --color-canvas-subtle           : #f1ead9 !important;
      --color-canvas-inset            : #e8e0cc !important;
      --color-canvas-overlay          : #faf7f2 !important;
      --bgColor-default               : #faf7f2 !important;
      --bgColor-muted                 : #f1ead9 !important;
      --bgColor-inset                 : #e8e0cc !important;
      --bgColor-overlay               : #faf7f2 !important;
      --bgColor-neutral-muted         : #ece4d0 !important;
      --bgColor-attention-muted       : #fdf3dc !important;
      --bgColor-success-muted         : #d9eede !important;
      --bgColor-danger-muted          : #fde8e4 !important;
      /* foreground */
      --color-fg-default              : #1a1612 !important;
      --color-fg-muted                : #4a4038 !important;
      --color-fg-subtle               : #7a6e60 !important;
      --color-fg-on-emphasis          : #faf7f2 !important;
      --fgColor-default               : #1a1612 !important;
      --fgColor-muted                 : #4a4038 !important;
      --fgColor-subtle                : #7a6e60 !important;
      --fgColor-onEmphasis            : #faf7f2 !important;
      /* warm accent (replaces GitHub blue) */
      --color-accent-fg               : #9a4e1e !important;
      --color-accent-emphasis         : #9a4e1e !important;
      --color-accent-subtle           : #f5e4d4 !important;
      --fgColor-accent                : #9a4e1e !important;
      --fgColor-link                  : #9a4e1e !important;
      --bgColor-accent-muted          : #f5e4d4 !important;
      --borderColor-accent-emphasis   : #9a4e1e !important;
      /* borders */
      --color-border-default          : #d8cfc0 !important;
      --color-border-muted            : #e4ddd0 !important;
      --color-border-subtle           : rgba(200,185,165,.30) !important;
      --borderColor-default           : #d8cfc0 !important;
      --borderColor-muted             : #e4ddd0 !important;
      --borderColor-subtle            : rgba(200,185,165,.25) !important;
      --borderColor-emphasis          : #b8afa0 !important;
      /* neutral */
      --color-neutral-subtle          : #ece4d0 !important;
      --color-neutral-muted           : rgba(195,180,158,.4) !important;
      --color-neutral-emphasis        : #6a5e50 !important;
      --color-neutral-emphasis-plus   : #4a4038 !important;
      /* header */
      --color-header-bg               : #eee8d8 !important;
      --color-header-divider          : #d8cfc2 !important;
      --color-header-logo             : #1a1612 !important;
      --color-header-text             : #1a1612 !important;
      --headerBg                      : #eee8d8 !important;
      /* buttons */
      --color-btn-text                : #1a1612 !important;
      --color-btn-bg                  : #f1ead9 !important;
      --color-btn-border              : rgba(180,165,145,.5) !important;
      --color-btn-hover-bg            : #e8e0cc !important;
      --color-btn-hover-border        : rgba(180,165,145,.7) !important;
      --color-btn-active-bg           : #ddd6c2 !important;
      --btnColor-default-fg           : #1a1612 !important;
      --btnColor-default-bg           : #f1ead9 !important;
      --btnColor-default-border       : rgba(180,165,145,.5) !important;
      --btnColor-primary-fg           : #faf7f2 !important;
      /* misc */
      --color-sidenav-selected-bg     : #e4ddd0 !important;
      --color-attention-subtle        : #fdf3dc !important;
      --color-success-subtle          : #d9eede !important;
    }

    /* System light with auto mode */
    @media (prefers-color-scheme: light) {
      html,
      html[data-color-mode="auto"],
      html[data-color-mode="auto"][data-dark-theme] {
        --color-canvas-default        : #faf7f2 !important;
        --color-canvas-subtle         : #f1ead9 !important;
        --color-canvas-inset          : #e8e0cc !important;
        --color-canvas-overlay        : #faf7f2 !important;
        --bgColor-default             : #faf7f2 !important;
        --bgColor-muted               : #f1ead9 !important;
        --bgColor-inset               : #e8e0cc !important;
        --bgColor-neutral-muted       : #ece4d0 !important;
        --color-fg-default            : #1a1612 !important;
        --color-fg-muted              : #4a4038 !important;
        --fgColor-default             : #1a1612 !important;
        --fgColor-muted               : #4a4038 !important;
        --color-accent-fg             : #9a4e1e !important;
        --fgColor-link                : #9a4e1e !important;
        --color-border-default        : #d8cfc0 !important;
        --borderColor-default         : #d8cfc0 !important;
        --color-header-bg             : #eee8d8 !important;
        --headerBg                    : #eee8d8 !important;
        --color-btn-text              : #1a1612 !important;
        --color-btn-bg                : #f1ead9 !important;
        --btnColor-default-fg         : #1a1612 !important;
        --btnColor-default-bg         : #f1ead9 !important;
        --btnColor-primary-fg         : #faf7f2 !important;
      }
    }


    /* ════════════════════════════════════════════════════════════════════
       DARK PALETTE
       Must be declared AFTER the light blocks above.
       For auto+system-dark: same or higher specificity selectors inside
       @media ensure the dark values win (last-in-source with !important).
    ════════════════════════════════════════════════════════════════════ */

    html[data-color-mode="dark"],
    html[data-color-mode="dark"][data-dark-theme],
    html[data-color-mode="dark"][data-dark-theme="dark"],
    html[data-color-mode="dark"][data-dark-theme="dark_dimmed"],
    html[data-color-mode="dark"][data-dark-theme="dark_high_contrast"] {
      /* canvas */
      --color-canvas-default          : #1c1917 !important;
      --color-canvas-subtle           : #252019 !important;
      --color-canvas-inset            : #141210 !important;
      --color-canvas-overlay          : #2a2520 !important;
      --bgColor-default               : #1c1917 !important;
      --bgColor-muted                 : #252019 !important;
      --bgColor-inset                 : #141210 !important;
      --bgColor-overlay               : #2a2520 !important;
      --bgColor-neutral-muted         : #2e2820 !important;
      --bgColor-attention-muted       : #2e2510 !important;
      --bgColor-success-muted         : #182418 !important;
      --bgColor-danger-muted          : #2e1810 !important;
      /* foreground */
      --color-fg-default              : #e8e2d9 !important;
      --color-fg-muted                : #a09080 !important;
      --color-fg-subtle               : #685e54 !important;
      --color-fg-on-emphasis          : #e8e2d9 !important;
      --fgColor-default               : #e8e2d9 !important;
      --fgColor-muted                 : #a09080 !important;
      --fgColor-subtle                : #685e54 !important;
      --fgColor-onEmphasis            : #e8e2d9 !important;
      /* warm accent (replaces GitHub blue) */
      --color-accent-fg               : #d4905a !important;
      --color-accent-emphasis         : #c07840 !important;
      --color-accent-subtle           : #2e1e0e !important;
      --fgColor-accent                : #d4905a !important;
      --fgColor-link                  : #d4905a !important;
      --bgColor-accent-muted          : #2e1e0e !important;
      --borderColor-accent-emphasis   : #c07840 !important;
      /* borders */
      --color-border-default          : #363028 !important;
      --color-border-muted            : #2e2820 !important;
      --color-border-subtle           : rgba(80,70,60,.40) !important;
      --borderColor-default           : #363028 !important;
      --borderColor-muted             : #2e2820 !important;
      --borderColor-subtle            : rgba(80,70,60,.35) !important;
      --borderColor-emphasis          : #4a4038 !important;
      /* neutral */
      --color-neutral-subtle          : #2e2820 !important;
      --color-neutral-muted           : rgba(80,70,60,.4) !important;
      --color-neutral-emphasis        : #8a7e72 !important;
      --color-neutral-emphasis-plus   : #a09080 !important;
      /* header */
      --color-header-bg               : #141210 !important;
      --color-header-divider          : #2e2820 !important;
      --color-header-logo             : #e8e2d9 !important;
      --color-header-text             : #e8e2d9 !important;
      --headerBg                      : #141210 !important;
      /* buttons — the missing piece that made text invisible */
      --color-btn-text                : #e8e2d9 !important;
      --color-btn-bg                  : #2e2820 !important;
      --color-btn-border              : rgba(200,185,165,.25) !important;
      --color-btn-hover-bg            : #3a3228 !important;
      --color-btn-hover-border        : rgba(200,185,165,.40) !important;
      --color-btn-active-bg           : #443c30 !important;
      --color-btn-selected-bg         : #2a2419 !important;
      --btnColor-default-fg           : #e8e2d9 !important;
      --btnColor-default-bg           : #2e2820 !important;
      --btnColor-default-border       : rgba(200,185,165,.25) !important;
      --btnColor-default-hover-bg     : #3a3228 !important;
      --btnColor-default-hover-fg     : #e8e2d9 !important;
      --btnColor-default-active-bg    : #443c30 !important;
      --btnColor-primary-fg           : #faf7f2 !important;
      --btnColor-danger-fg            : #faf7f2 !important;
      /* misc */
      --color-sidenav-selected-bg     : #2e2820 !important;
      --color-attention-subtle        : #2e2510 !important;
      --color-success-subtle          : #182418 !important;
    }

    /* ─── System dark (auto mode following OS preference) ───────────────
       CRITICAL: Placed AFTER the explicit-light blocks above.
       Includes html[data-color-mode="auto"][data-light-theme] with the
       same (0,2,1) specificity → last-in-source wins. This is the fix
       for the core dark-mode bug. ──────────────────────────────────── */
    @media (prefers-color-scheme: dark) {
      html,
      html[data-color-mode="auto"],
      html[data-color-mode="auto"][data-light-theme],
      html[data-color-mode="auto"][data-dark-theme],
      html[data-color-mode="auto"][data-light-theme][data-dark-theme] {
        /* canvas */
        --color-canvas-default        : #1c1917 !important;
        --color-canvas-subtle         : #252019 !important;
        --color-canvas-inset          : #141210 !important;
        --color-canvas-overlay        : #2a2520 !important;
        --bgColor-default             : #1c1917 !important;
        --bgColor-muted               : #252019 !important;
        --bgColor-inset               : #141210 !important;
        --bgColor-overlay             : #2a2520 !important;
        --bgColor-neutral-muted       : #2e2820 !important;
        --bgColor-attention-muted     : #2e2510 !important;
        --bgColor-success-muted       : #182418 !important;
        /* foreground */
        --color-fg-default            : #e8e2d9 !important;
        --color-fg-muted              : #a09080 !important;
        --color-fg-subtle             : #685e54 !important;
        --color-fg-on-emphasis        : #e8e2d9 !important;
        --fgColor-default             : #e8e2d9 !important;
        --fgColor-muted               : #a09080 !important;
        --fgColor-subtle              : #685e54 !important;
        --fgColor-onEmphasis          : #e8e2d9 !important;
        /* warm accent */
        --color-accent-fg             : #d4905a !important;
        --color-accent-emphasis       : #c07840 !important;
        --color-accent-subtle         : #2e1e0e !important;
        --fgColor-accent              : #d4905a !important;
        --fgColor-link                : #d4905a !important;
        --bgColor-accent-muted        : #2e1e0e !important;
        /* borders */
        --color-border-default        : #363028 !important;
        --color-border-muted          : #2e2820 !important;
        --color-border-subtle         : rgba(80,70,60,.40) !important;
        --borderColor-default         : #363028 !important;
        --borderColor-muted           : #2e2820 !important;
        --borderColor-subtle          : rgba(80,70,60,.35) !important;
        /* neutral */
        --color-neutral-subtle        : #2e2820 !important;
        --color-neutral-muted         : rgba(80,70,60,.4) !important;
        /* header */
        --color-header-bg             : #141210 !important;
        --color-header-logo           : #e8e2d9 !important;
        --color-header-text           : #e8e2d9 !important;
        --headerBg                    : #141210 !important;
        /* buttons */
        --color-btn-text              : #e8e2d9 !important;
        --color-btn-bg                : #2e2820 !important;
        --color-btn-border            : rgba(200,185,165,.25) !important;
        --color-btn-hover-bg          : #3a3228 !important;
        --color-btn-hover-border      : rgba(200,185,165,.40) !important;
        --color-btn-active-bg         : #443c30 !important;
        --btnColor-default-fg         : #e8e2d9 !important;
        --btnColor-default-bg         : #2e2820 !important;
        --btnColor-default-border     : rgba(200,185,165,.25) !important;
        --btnColor-default-hover-bg   : #3a3228 !important;
        --btnColor-default-hover-fg   : #e8e2d9 !important;
        --btnColor-primary-fg         : #faf7f2 !important;
        --color-sidenav-selected-bg   : #2e2820 !important;
        --color-neutral-emphasis      : #8a7e72 !important;
        --color-neutral-emphasis-plus : #a09080 !important;
      }
    }


    /* ════════════════════════════════════════════════════════════════════
       DIRECT ELEMENT OVERRIDES
       For components that hard-code colours rather than reading tokens.
    ════════════════════════════════════════════════════════════════════ */

    body, .application-main, .Layout, .repository-content,
    .js-header-wrapper, .AppHeader, .AppHeader-globalBar,
    .AppHeader-localBar, .AppHeader-context {
      background-color: var(--color-canvas-default) !important;
    }
    .UnderlineNav, .UnderlineNav-body, .js-repo-nav {
      background-color: var(--color-canvas-default) !important;
    }
    .discussion-sidebar, .js-discussion-sidebar,
    .Layout-sidebar .Box, .BorderGrid-cell {
      background-color: var(--color-canvas-subtle) !important;
    }
    pre, .highlight, .highlight pre, div.highlight {
      background-color: var(--color-canvas-inset) !important;
      border-color: var(--color-border-muted) !important;
    }
    :not(pre) > code {
      background-color: var(--color-neutral-subtle) !important;
      border-color: var(--color-border-muted) !important;
    }
    .markdown-body table tr {
      background-color: var(--color-canvas-default) !important;
    }
    .markdown-body table tr:nth-child(2n),
    .comment-body table tr:nth-child(2n) {
      background-color: var(--color-canvas-subtle) !important;
    }
    .js-navigation-container tr,
    .react-directory-row {
      background-color: var(--color-canvas-default) !important;
    }
    .js-navigation-container tr:hover,
    .react-directory-row:hover {
      background-color: var(--color-canvas-subtle) !important;
    }
    .commit-tease, .repository-content .Box > .Box-header {
      background-color: var(--color-canvas-subtle) !important;
      border-color: var(--color-border-muted) !important;
    }
    .dropdown-menu, .SelectMenu-modal, .Overlay, .Popover-message {
      background-color: var(--color-canvas-overlay) !important;
      border-color: var(--color-border-default) !important;
    }

    /* Link / accent colour — direct override for anything that ignores the var */
    a, a:visited {
      color: var(--color-accent-fg) !important;
    }
    a:hover { opacity: .85 !important; }

    /* Button foreground — direct override so icon SVGs also get correct fill */
    .btn, .btn-sm, .btn-large, .btn-outline,
    .btn-invisible, .btn-danger {
      color: var(--color-btn-text) !important;
    }
    .btn-primary {
      color: var(--btnColor-primary-fg) !important;
    }
    /* Icon SVGs inside buttons inherit currentColor via fill */
    .btn svg, .btn-sm svg, .btn-outline svg, .btn-invisible svg {
      fill: currentColor !important;
      color: var(--color-btn-text) !important;
    }


    /* ════════════════════════════════════════════════════════════════════
       UNIVERSAL SERIF
    ════════════════════════════════════════════════════════════════════ */
    *, *::before, *::after { font-family: var(--cs-serif) !important; }


    /* ════════════════════════════════════════════════════════════════════
       MONOSPACE RESTORE  (after the universal rule)
    ════════════════════════════════════════════════════════════════════ */
    code, pre, kbd, samp, tt,
    .blob-code, .blob-code-inner, .blob-num,
    .highlight, .highlight *,
    .js-file-line, .js-file-line-container,
    .cm-editor, .cm-editor *, .cm-content, .cm-scroller,
    .CodeMirror, .CodeMirror *,
    [class^="pl-"], [class*=" pl-"],
    .diff-table .blob-code-inner, .diff-table .blob-num,
    .ghd-diff-line-code, .react-code-text, .react-line-number {
      font-family: var(--cs-mono) !important;
    }


    /* ── Sizes ─────────────────────────────────────────────────────────── */
    body { font-size: var(--cs-base) !important; }
    .markdown-body, .comment-body, .js-comment-body {
      font-size: var(--cs-base) !important;
      line-height: 1.78 !important;
    }
    code, pre code, .blob-code-inner, .js-file-line {
      font-family: var(--cs-mono) !important;
      font-size: var(--cs-sm) !important;
      line-height: 1.6 !important;
    }
    .markdown-body :not(pre) > code,
    .comment-body  :not(pre) > code {
      font-family: var(--cs-mono) !important;
      font-size: var(--cs-sm) !important;
    }
    .markdown-body h1,.comment-body h1{font-size:var(--cs-3xl)!important;line-height:1.2 !important}
    .markdown-body h2,.comment-body h2{font-size:var(--cs-2xl)!important;line-height:1.25!important}
    .markdown-body h3,.comment-body h3{font-size:var(--cs-xl) !important;line-height:1.3 !important}
    .markdown-body h4,.comment-body h4{font-size:var(--cs-lg) !important}
    .markdown-body h5,.comment-body h5{font-size:var(--cs-md) !important}
    .markdown-body h6,.comment-body h6{font-size:var(--cs-base)!important}
    .gh-header-title,.issue-title,bdi.js-issue-title{font-size:var(--cs-2xl)!important;line-height:1.3!important}
    .btn,.btn-primary,.btn-sm,.btn-large,.btn-danger,.btn-outline,.btn-invisible{font-size:var(--cs-sm)!important}
    .Label,.Counter,.IssueLabel,.f6,.text-small{font-size:var(--cs-xs)!important}
    .f1{font-size:var(--cs-3xl)!important}.f2{font-size:var(--cs-2xl)!important}
    .f3{font-size:var(--cs-xl)!important} .f4{font-size:var(--cs-lg)!important}
    .f5{font-size:var(--cs-base)!important}
    .js-comment-field,.comment-form-textarea{font-size:var(--cs-base)!important;line-height:1.7!important}


    /* ════════════════════════════════════════════════════════════════════
       STICKY COMMENT BOX
    ════════════════════════════════════════════════════════════════════ */
    .cs-sticky-wrap {
      position  : fixed        !important;
      bottom    : 0            !important;
      left      : 0            !important;
      width     : 100vw        !important;
      z-index   : 300          !important;
      background: var(--color-canvas-default) !important;
      border-top: 1px solid var(--color-border-default) !important;
      box-shadow: 0 -6px 28px rgba(0,0,0,.14), 0 -1px 4px rgba(0,0,0,.07) !important;
      padding   : 0            !important;
      box-sizing: border-box   !important;
      transition: box-shadow .2s ease !important;
    }
    .cs-sticky-wrap:focus-within {
      box-shadow: 0 -8px 40px rgba(0,0,0,.22), 0 -1px 4px rgba(0,0,0,.07) !important;
    }

    /* Toggle button — icon only, aligned to the right */
    .cs-toggle-btn {
      display        : inline-flex       !important;
      align-items    : center            !important;
      justify-content: center            !important;
      padding        : 6px 16px          !important;
      cursor         : pointer           !important;
      background     : var(--color-canvas-subtle)   !important;
      border-bottom  : 1px solid var(--color-border-muted) !important;
      font-size      : 16px              !important;
      line-height    : 1                 !important;
      color          : var(--fgColor-muted) !important;
      user-select    : none              !important;
      box-sizing     : border-box        !important;
      float          : right             !important;
      min-height     : 34px              !important;
    }
    .cs-toggle-btn:hover {
      background: var(--color-canvas-inset)   !important;
      color     : var(--fgColor-default)       !important;
    }
    .cs-toggle-btn-icon {
      display    : inline-block !important;
      font-style : normal       !important;
      line-height: 1            !important;
      transition : transform .2s ease !important;
    }
    .cs-sticky-collapsed .cs-toggle-btn-icon {
      transform: rotate(180deg) !important;
    }

    /* Full-screen expand button — aligned near the collapse toggle */
    .cs-fullscreen-btn {
      display        : inline-flex       !important;
      align-items    : center            !important;
      justify-content: center            !important;
      padding        : 6px 14px          !important;
      cursor         : pointer           !important;
      background     : var(--color-canvas-subtle)   !important;
      border-bottom  : 1px solid var(--color-border-muted) !important;
      font-size      : 15px              !important;
      line-height    : 1                 !important;
      color          : var(--fgColor-muted) !important;
      user-select    : none              !important;
      box-sizing     : border-box        !important;
      float          : right             !important;
      clear          : right             !important;
      min-height     : 34px              !important;
    }
    .cs-fullscreen-btn:hover {
      background: var(--color-canvas-inset)   !important;
      color     : var(--fgColor-default)       !important;
    }
    /* When collapsed, sit next to the toggle (remove clear) */
    .cs-sticky-collapsed .cs-fullscreen-btn {
      clear: none !important;
    }

    /* Content area — flex column so the textarea fills remaining space */
    .cs-sticky-content {
      display         : flex              !important;
      flex-direction  : column            !important;
      padding         : 10px 16px env(safe-area-inset-bottom, 8px) !important;
      box-sizing      : border-box        !important;
      overflow-y      : hidden            !important;
    }
    .cs-sticky-content textarea {
      flex            : 1 1 auto          !important;
      min-height      : 60px              !important;
    }
    /* Match avatar top spacing to the comment box wrapper's 8px padding-top */
    .cs-sticky-content [class*="avatarLink"] {
      margin-top: 8px !important;
    }
    /* Hide the "Add a comment" heading inside the composer */
    .cs-sticky-content [class*="heading__"],
    .cs-sticky-content h2:first-child {
      display: none !important;
    }
    .cs-sticky-collapsed .cs-sticky-content {
      display: none !important;
    }

    .cs-sticky-spacer { pointer-events:none; visibility:hidden; }

    /* Sidebar toggle — same float pattern as fullscreen btn */
    .cs-sidebar-toggle {
      display        : inline-flex       !important;
      align-items    : center            !important;
      justify-content: center            !important;
      padding        : 6px 14px          !important;
      cursor         : pointer           !important;
      background     : var(--color-canvas-subtle)   !important;
      border-bottom  : 1px solid var(--color-border-muted) !important;
      font-size      : 15px              !important;
      line-height    : 1                 !important;
      color          : var(--fgColor-muted) !important;
      user-select    : none              !important;
      box-sizing     : border-box        !important;
      float          : right             !important;
      clear          : right             !important;
      min-height     : 34px              !important;
    }
    .cs-sidebar-toggle:hover {
      background: var(--color-canvas-inset)   !important;
      color     : var(--fgColor-default)       !important;
    }
    .cs-sticky-collapsed .cs-sidebar-toggle {
      clear: none !important;
    }
    .cs-sticky-content textarea {
      overflow-y: auto                      !important;
      resize: none                          !important;
    }

    /* Height-toggle button — same float pattern */
    .cs-height-btn {
      display        : inline-flex       !important;
      align-items    : center            !important;
      justify-content: center            !important;
      padding        : 6px 12px          !important;
      cursor         : pointer           !important;
      background     : var(--color-canvas-subtle)   !important;
      border-bottom  : 1px solid var(--color-border-muted) !important;
      font-size      : 14px              !important;
      line-height    : 1                 !important;
      color          : var(--fgColor-muted) !important;
      user-select    : none              !important;
      box-sizing     : border-box        !important;
      float          : right             !important;
      clear          : right             !important;
      min-height     : 34px              !important;
    }
    .cs-height-btn:hover {
      background: var(--color-canvas-inset)   !important;
      color     : var(--fgColor-default)       !important;
    }
    .cs-sticky-collapsed .cs-height-btn {
      clear: none !important;
    }
    /* Sliding animation for drag gesture */
    .cs-sticky-dragging {
      transition: none !important;
      user-select  : none !important;
    }
    .cs-sticky-sliding {
      transition: transform .3s cubic-bezier(.4,0,.2,1) !important;
    }

    /* Pane mode (projects page side panel) — sticky inside the scrollable pane */
    .cs-sticky-pane {
      position  : sticky        !important;
      bottom    : 0             !important;
      left      : auto          !important;
      width     : auto          !important;
    }
    /* When collapsed in pane mode the toggle (float:right) makes the wrapper
       shrink to zero height and lose stickiness. Keep min-height. */
    .cs-sticky-pane.cs-sticky-collapsed {
      min-height: 34px          !important;
      overflow  : hidden        !important;
    }


    /* ════════════════════════════════════════════════════════════════════
       HIDE FLOATING ISSUE TITLE BAR
    ════════════════════════════════════════════════════════════════════ */
    #issue-viewer-sticky-header {
      display: none !important;
    }


    /* ════════════════════════════════════════════════════════════════════
       SIDEBAR COLLAPSE TOGGLE
    ════════════════════════════════════════════════════════════════════ */
    .cs-sidebar-collapsed [class*="metadataSidebar"] {
      display: none !important;
    }
    .cs-sidebar-collapsed [class*="contentArea"] {
      max-width: none !important;
    }
  `);


  // ══════════════════════════════════════════════════════════════════════════
  // GOOGLE FONT — best-effort; Georgia kicks in if Lora is blocked
  // ══════════════════════════════════════════════════════════════════════════
  function injectFont() {
    if (document.querySelector('link[data-cs-font]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.csFont = '1';
    link.href = 'https://fonts.googleapis.com/css2?'
      + 'family=Lora:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap';
    document.head.appendChild(link);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectFont, { once: true });
  } else {
    injectFont();
  }


  // ══════════════════════════════════════════════════════════════════════════
  // STICKY COMMENT BOX
  // ══════════════════════════════════════════════════════════════════════════

  // Match issue pages, discussion pages, and projects-page issue panes
  // (excludes pull requests)
  const ISSUE_PR_RE  = /^\/[^/]+\/[^/]+\/(issues|discussions)\/\d+([/?#]|$)/;
  const PROJ_PANE_RE = /\/projects\/\d+\/views\/\d+.*pane=issue/;
  const MAIN_SEL     = ['.Layout-main', '.repository-content', '[role="main"]'];
  const PROJ_CONTENT_SEL = '[class*="contentArea"]';

  let _ro = null, _mo = null, _spacer = null, _sticky = null, _taOverhead = 0;
  let _isProjectPane = false;
  let _lastUrl = location.href;

  function firstMatch(sels) {
    for (const s of sels) { const el = document.querySelector(s); if (el) return el; }
    return null;
  }

  function reposition() {
    if (!_sticky) return;
    if (_spacer) _spacer.style.height = _sticky.offsetHeight + 'px';
    if (_isProjectPane) {
      const content = document.querySelector(PROJ_CONTENT_SEL);
      if (content) {
        const r = content.getBoundingClientRect();
        _sticky.style.width  = r.width + 'px';
        _sticky.style.left   = r.left + 'px';
      }
    }
    // Dynamically fill the textarea to match the content height
    if (typeof _taOverhead !== 'undefined' && _taOverhead > 20) {
      const content = _sticky.querySelector('.cs-sticky-content');
      if (!content || content.classList.contains('cs-sticky-collapsed')) return;
      const textarea = content.querySelector('textarea');
      if (!textarea) return;
      const ch = content.offsetHeight;
      if (ch > 200) {
        textarea.style.setProperty('height', (ch - _taOverhead) + 'px', 'important');
        textarea.style.setProperty('max-height', 'none', 'important');
      }
    }
  }

  function teardown() {
    window.removeEventListener('resize', reposition);
    if (_ro) { _ro.disconnect(); _ro = null; }
    // NOTE: _mo is intentionally NOT disconnected here — we keep a persistent
    //       MutationObserver alive across SPA navigations so it can detect
    //       comment forms injected after dynamic page loads.
    if (_spacer) { _spacer.remove(); _spacer = null; }
    if (_sticky) {
      // Unwrap cs-sticky-content children back to the wrapper before removing
      const content = _sticky.querySelector('.cs-sticky-content');
      if (content) {
        while (content.firstChild) _sticky.insertBefore(content.firstChild, content);
        content.remove();
      }
      const btn = _sticky.querySelector('.cs-toggle-btn');
      if (btn) btn.remove();
      const fsBtn = _sticky.querySelector('.cs-fullscreen-btn');
      if (fsBtn) fsBtn.remove();
      const sbToggle = _sticky.querySelector('.cs-sidebar-toggle');
      if (sbToggle) sbToggle.remove();
      const hBtn = _sticky.querySelector('.cs-height-btn');
      if (hBtn) hBtn.remove();

      _sticky.classList.remove('cs-sticky-wrap', 'cs-sticky-collapsed', 'cs-sticky-pane', 'cs-fullscreen-active');
      _sticky.style.cssText = '';
      _sticky = null;
    }
  }

  /**
   * Find the new-comment form.
   *
   * Strategy A — named selectors (fast path for classic GitHub markup).
   * Strategy B — find the LAST textarea on the page.
   *   The new-comment box is always the last interactive textarea in the
   *   timeline. Walk up to its <form> ancestor, then one more level for
   *   visual padding (the form's parent div usually contains the avatar + form).
   * Strategy C — modern React-based GitHub: textarea is NOT inside a <form>.
   *   Walk up the DOM to find the #react-issue-comment-composer container
   *   (React root for the comment composer).
   */
  function findCommentForm() {
    const directSels = [
      '.timeline-new-comment',
      '.js-new-comment-form',
      '#partial-new-comment-form-actions',
      '.new-comment-form-container',
      '.new-comment-form',
    ];
    for (const s of directSels) {
      const el = document.querySelector(s);
      if (el) return el;
    }

    // Strategy B: find a textarea that looks like a comment field.
    // On classic issues pages the last textarea is the comment box, but on
    // projects pages the comment textarea may appear earlier (before other
    // unrelated textareas like "feedback"). Iterate in reverse so the
    // bottom-most comment textarea is preferred.
    const textareas = document.querySelectorAll('textarea');
    if (!textareas.length) return null;

    for (let i = textareas.length - 1; i >= 0; i--) {
      const ta = textareas[i];
      const name = (ta.name || '').toLowerCase();
      const ph   = (ta.placeholder || '').toLowerCase();
      const id   = (ta.id || '').toLowerCase();
      const looksLikeComment = name.includes('comment') || name.includes('body')
        || ph.includes('comment') || ph.includes('reply')
        || id.includes('comment') || id.includes('new_');
      if (!looksLikeComment) continue;

      // Try form-based strategy
      const form = ta.closest('form');
      if (form) return form.parentElement || form;

      // Try walking up to #react-issue-comment-composer
      let el = ta;
      let depth = 0;
      while (el && depth < 20) {
        const parent = el.parentElement;
        if (!parent) break;
        if (parent.id === 'react-issue-comment-composer') {
          return parent;
        }
        el = parent;
        depth++;
      }

      // Walk up ~4 levels for basic padding
      el = ta;
      for (let j = 0; j < 4; j++) {
        if (el.parentElement) el = el.parentElement;
        else break;
      }
      return el;
    }

    return null;
  }

  function applySticky(wrapper) {
    if (!wrapper || wrapper.classList.contains('cs-sticky-wrap')) return;

    _isProjectPane = PROJ_PANE_RE.test(location.href);
    _spacer = document.createElement('div');
    _spacer.className = 'cs-sticky-spacer';
    wrapper.parentNode.insertBefore(_spacer, wrapper);

    _sticky = wrapper;
    _sticky.classList.add('cs-sticky-wrap');
    if (_isProjectPane) _sticky.classList.add('cs-sticky-pane');

    // Wrap all existing children in a content div so we can hide them on collapse
    const content = document.createElement('div');
    content.className = 'cs-sticky-content';
    while (_sticky.firstChild) content.appendChild(_sticky.firstChild);

    // Build the toggle button (prepended so it's always the topmost element)
    const btn = document.createElement('div');
    btn.className = 'cs-toggle-btn';
    btn.setAttribute('role', 'button');
    btn.setAttribute('title', 'Collapse comment box');
    btn.innerHTML =
      '<span class="cs-toggle-btn-icon" aria-hidden="true">☰</span>';

    btn.addEventListener('click', () => {
      const collapsed = _sticky.classList.toggle('cs-sticky-collapsed');
      btn.title = collapsed ? 'Expand comment box' : 'Collapse comment box';
      reposition(); // keep spacer height in sync
    });

    // Build the full-screen expand button
    const fsBtn = document.createElement('div');
    fsBtn.className = 'cs-fullscreen-btn';
    fsBtn.setAttribute('role', 'button');
    fsBtn.setAttribute('title', 'Expand to full screen');
    fsBtn.innerHTML = '<span aria-hidden="true">⛶</span>'; // full-screen icon

    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
        fsBtn.title = 'Exit full screen';
      } else {
        document.exitFullscreen().catch(() => {});
        fsBtn.title = 'Expand to full screen';
      }
    });

    // Build the height-toggle button (3-way: original / half / full)
    const hBtn = document.createElement('div');
    hBtn.className = 'cs-height-btn';
    hBtn.setAttribute('role', 'button');
    hBtn.setAttribute('title', 'Expand height');
    hBtn.innerHTML = '<span aria-hidden="true">⇗⇙</span>';
    let _hState = 0; // 0=original, 1=half-vh, 2=full-vh

    hBtn.addEventListener('click', () => {
      _hState = (_hState + 1) % 3;
      const vh = window.innerHeight;
      let newH, useHeight;
      if (_hState === 0) {
        newH = initHeight;
        useHeight = false;
        hBtn.title = 'Expand height';
      } else if (_hState === 1) {
        newH = Math.round(vh * 0.5);
        useHeight = true;
        hBtn.title = 'Half height';
      } else {
        newH = vh - 60; // leave room for toggle buttons
        useHeight = true;
        hBtn.title = 'Full height';
      }
      // Measure non-textarea overhead inside content, set textarea height
      if (useHeight) {
        content.style.cssText = 'height:' + newH + 'px';
        var overhead = content.offsetHeight - textarea.offsetHeight;
        textarea.style.setProperty('height', (newH - overhead) + 'px', 'important');
        textarea.style.setProperty('max-height', 'none', 'important');
      } else {
        content.style.cssText = 'max-height:' + newH + 'px';
        textarea.style.removeProperty('height');
      }
      reposition();
    });

    _sticky.appendChild(btn);
    _sticky.appendChild(fsBtn);
    _sticky.appendChild(hBtn);
    _sticky.appendChild(content);

    // Relocate sidebar toggle if it was placed outside the sticky wrapper
    // (race-condition fix: setupSidebar may fire before _sticky exists)
    const existingSb = document.querySelector('.cs-sidebar-toggle');
    if (existingSb && existingSb.parentElement !== _sticky) {
      _sticky.insertBefore(existingSb, content);
    }

    reposition();
    window.addEventListener('resize', reposition, { passive: true });

    _ro = new ResizeObserver(reposition);
    _ro.observe(_sticky);

    // GitHub auto-resizes the textarea for long content, inflating the
    // content div. Reset textarea height before measuring so the capture
    // reflects the unexpanded (empty-content) size.
    const textarea = content.querySelector('textarea');
    if (textarea) {
      textarea.style.setProperty('max-height', 'none', 'important');
      textarea.style.removeProperty('height');
    }
    // Capture initial height — content never grows beyond this
    const initHeight = content.offsetHeight;
    content.style.maxHeight = initHeight + 'px';
    // Lock textarea height to initial overhead — paste won't expand it
    if (textarea) {
      _taOverhead = initHeight - textarea.offsetHeight;
      textarea.style.setProperty('height', (initHeight - _taOverhead) + 'px', 'important');
      textarea.style.setProperty('max-height', 'none', 'important');
    }

    // ── Drag-gesture collapse/expand on the sticky area ──────────────
    let dragStartY = 0, dragOffset = 0, isDragging = false;

    function onPointerDown(e) {
      if (e.target.closest('textarea, button, [role="button"], a, input')) return;
      dragStartY = e.clientY;
      dragOffset = 0;
      isDragging = true;
      _sticky.classList.add('cs-sticky-dragging');
      _sticky.classList.remove('cs-sticky-sliding');
      content.style.transform = '';
      _sticky.setPointerCapture(e.pointerId);
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      dragOffset = e.clientY - dragStartY;
      // Clamp: allow pull-down to collapse, push-up to a limit
      const clamped = Math.min(Math.max(dragOffset, -initHeight * 0.3), initHeight);
      content.style.transform = `translateY(${clamped}px)`;
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      _sticky.classList.remove('cs-sticky-dragging');
      _sticky.classList.add('cs-sticky-sliding');

      const THRESHOLD = 60; // px threshold to toggle
      if (dragOffset > THRESHOLD) {
        // Dragged downward → collapse
        content.style.transform = `translateY(${initHeight}px)`;
        setTimeout(() => {
          content.style.transform = '';
          _sticky.classList.add('cs-sticky-collapsed');
          _sticky.querySelector('.cs-toggle-btn').title = 'Expand comment box';
          reposition();
        }, 300);
      } else if (dragOffset < -THRESHOLD && _sticky.classList.contains('cs-sticky-collapsed')) {
        // Dragged upward while collapsed → expand
        _sticky.classList.remove('cs-sticky-collapsed');
        content.style.transform = `translateY(${-initHeight}px)`;
        setTimeout(() => {
          content.style.transform = '';
          _sticky.classList.remove('cs-sticky-sliding');
          _sticky.querySelector('.cs-toggle-btn').title = 'Collapse comment box';
          reposition();
        }, 300);
      } else {
        // Snap back
        content.style.transform = '';
        setTimeout(() => _sticky.classList.remove('cs-sticky-sliding'), 350);
      }
    }

    _sticky.addEventListener('pointerdown', onPointerDown, { passive: true });
    _sticky.addEventListener('pointermove', onPointerMove, { passive: true });
    _sticky.addEventListener('pointerup', onPointerUp);
    _sticky.addEventListener('pointercancel', onPointerUp);
  }

  function isOnIssuePage() {
    return ISSUE_PR_RE.test(location.pathname) || PROJ_PANE_RE.test(location.href);
  }

  function trySticky() {
    if (!isOnIssuePage()) return false;
    _isProjectPane = PROJ_PANE_RE.test(location.href);
    const f = findCommentForm();
    if (f) { applySticky(f); return true; }
    return false;
  }

  function setup() {
    try {
      teardown();
      if (!isOnIssuePage()) { window.__cs_dbg = 'exit:no-match'; return; }
      if (trySticky()) { window.__cs_dbg = 'sticky:applied-on-first-try'; return; }

      // Form not yet in DOM — the persistent MutationObserver (booted below)
      // will pick it up when it appears. Also run polling as a fallback.
      window.__cs_dbg = 'sticky:deferred-to-mo';

      // Belt-and-suspenders polling
      let pollAttempts = 0;
      const MAX_POLL = 30;
      function poll() {
        if (_sticky) { window.__cs_dbg = 'sticky:poll-stopped-already-applied'; return; }
        if (!isOnIssuePage() || location.href !== _lastUrl) { window.__cs_dbg = 'sticky:poll-url-changed'; return; }
        if (++pollAttempts > MAX_POLL) { window.__cs_dbg = 'sticky:poll-exhausted'; return; }
        if (trySticky()) { window.__cs_dbg = 'sticky:applied-via-poll'; return; }
        window.__cs_dbg = 'sticky:poll-' + pollAttempts + '-failed';
        setTimeout(poll, 1000);
      }
      setTimeout(poll, 500);
    } catch(e) {
      window.__cs_dbg = 'setup-error:' + e.message;
    }
  }

  // ── Persistent MutationObserver (never disconnected) ───────────────────
  //    Survives SPA navigation so it catches comment forms rendered after
  //    dynamic page loads (e.g. clicking an issue from the issue list).
  _mo = new MutationObserver(() => {
    try {
      if (!isOnIssuePage()) return;          // not on an issue page
      if (_sticky) return;                    // already applied
      if (trySticky()) { window.__cs_dbg = 'sticky:applied-via-persistent-mo'; }
    } catch(e) { window.__cs_dbg = 'mo-error:' + e.message; }
  });
  _mo.observe(document.body, { childList: true, subtree: true });

  // ── History monkey-patching: detect SPA navigations ───────────────────
  //    GitHub's client-side router calls pushState / replaceState when
  //    navigating between pages. We intercept these to trigger setup().
  //    NOTE: also re-runs setupSidebar() here — it used to only be bound to
  //    turbo:load/turbo:render/pjax:end, which don't fire for this kind of
  //    SPA nav, so the sidebar-collapse toggle (mounted inside _sticky) was
  //    torn down by setup()'s teardown() and never recreated.
  (function patchHistory() {
    const _pushState    = history.pushState.bind(history);
    const _replaceState = history.replaceState.bind(history);

    history.pushState = function () {
      _pushState.apply(history, arguments);
      setTimeout(onUrlChange, 50);
    };
    history.replaceState = function () {
      _replaceState.apply(history, arguments);
      setTimeout(onUrlChange, 50);
    };
    window.addEventListener('popstate', () => setTimeout(onUrlChange, 50));

    function onUrlChange() {
      if (location.href === _lastUrl) return;
      _lastUrl = location.href;
      setup();
      setupSidebar();
    }
  })();

  // ══════════════════════════════════════════════════════════════════════════
  // BOOT — register setup() for DOMContentLoaded / direct call
  // ══════════════════════════════════════════════════════════════════════════

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }

  document.addEventListener('turbo:load',   () => setTimeout(setup, 200));
  document.addEventListener('turbo:render', () => setTimeout(setup, 200));
  document.addEventListener('pjax:end',     () => setTimeout(setup, 200));


  // ══════════════════════════════════════════════════════════════════════════
  // SIDEBAR COLLAPSE TOGGLE
  // ══════════════════════════════════════════════════════════════════════════

  const SIDEBAR_WRAPPER_SEL = '[class*="contentAndSidebarWrapper"]';
  const SIDEBAR_SEL         = '[class*="metadataSidebar"]';
  const CONTENT_SEL         = '[class*="contentArea"]';

  let _sidebarState = false; // false = visible (default), true = collapsed

  function findSidebarWrapper() {
    return document.querySelector(SIDEBAR_WRAPPER_SEL);
  }

  function applySidebarToggle() {
    const wrapper = findSidebarWrapper();
    if (!wrapper || document.querySelector('.cs-sidebar-toggle')) return;

    const sidebarToggle = document.createElement('div');
    sidebarToggle.className = 'cs-sidebar-toggle';
    sidebarToggle.setAttribute('role', 'button');

    // _sidebarState is a module-level preference that persists across SPA
    // navigations (it's not reset by teardown/re-creation of the toggle).
    // renderToggle() applies that persisted state to the freshly-mounted
    // wrapper/button so a collapsed pane stays collapsed on the next issue,
    // and the button icon/title always match the pane's actual state.
    function renderToggle() {
      wrapper.classList.toggle('cs-sidebar-collapsed', _sidebarState);
      sidebarToggle.title = _sidebarState ? 'Show sidebar' : 'Collapse sidebar';
      sidebarToggle.innerHTML = _sidebarState
        ? '☰ <span aria-hidden="true">◂</span>'
        : '☰ <span aria-hidden="true">▸</span>';
    }

    sidebarToggle.addEventListener('click', () => {
      _sidebarState = !_sidebarState;
      renderToggle();
    });

    renderToggle();

    // Place toggle in the sticky button row (next to fullscreen/collapse)
    if (_sticky) {
      // Insert before content, after fullscreen button
      const content = _sticky.querySelector('.cs-sticky-content');
      _sticky.insertBefore(sidebarToggle, content);
    } else {
      // Fallback: insert inside the sidebar wrapper
      const sidebar = wrapper.querySelector(SIDEBAR_SEL);
      if (sidebar) {
        sidebar.parentNode.insertBefore(sidebarToggle, sidebar);
      } else {
        wrapper.appendChild(sidebarToggle);
      }
    }
  }

  function trySidebar() {
    if (!isOnIssuePage()) return;
    applySidebarToggle();
  }

  function setupSidebar() {
    trySidebar();
    // Retry for React-rendered sidebars
    [1000, 3000].forEach(ms =>
      setTimeout(trySidebar, ms)
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupSidebar, { once: true });
  } else {
    setupSidebar();
  }

  document.addEventListener('turbo:load',   () => setTimeout(setupSidebar, 200));
  document.addEventListener('turbo:render', () => setTimeout(setupSidebar, 200));
  document.addEventListener('pjax:end',     () => setTimeout(setupSidebar, 200));

})();
