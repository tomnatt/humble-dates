# CLAUDE.md

## Project

Humble Dates is a Chrome extension (Manifest V3) for the Humble Bundle library pages
(`https://www.humblebundle.com/home/library*`, including subpaths such as `/home/library/content/`).

It looks for two phrases followed by a US-format `mm/dd/yyyy` date:

- `Keys expire. Please reveal your key before mm/dd/yyyy.` (an unrevealed key)
- `Key expired on mm/dd/yyyy` (a key whose deadline has passed)

For both, it appends a readable date after the date, e.g. `03/01/2027 (1st March 2027).`

For the "reveal" phrase only, if the date is on or before today + 4 months (past dates
included; set by `WARNING_MONTHS` in `content.js`), it sets the background of the enclosing `.divide-informational-secondary` div to deep
orange (`#e65100`). "Key expired on" dates are annotated but never highlighted.

The page shows "Key expired on" text without a full stop, so the annotation for that phrase ends
with one: `Key expired on 12/01/2026 (1st December 2026).` It is skipped if the text after the
date already starts with `.`, so a future markup change cannot produce `..`.

## Files

- `manifest.json`: extension manifest; a single content script, no permissions, no build step.
- `content.js`: all logic. Plain JavaScript in an IIFE, with no dependencies.
- `TODO.md`: the current task spec. It is gitignored and rewritten for each new task.

## How content.js works

- A TreeWalker visits text nodes that contain `mm/dd/yyyy`. A date is processed only when
  one of the phrases (`REVEAL_RE`: `reveal your key before`, `EXPIRED_RE`: `key expired on`)
  comes directly before it, either in the same text node or just before
  the element wrapping the date. This keeps unrelated dates on the page untouched.
- The text node is split after the date, and a `<span class="humble-dates-readable">` is inserted
  before the trailing full stop. For `EXPIRED_RE` matches, `startsWithFullStop` decides whether
  the span also carries a `.`. If that span is already the next sibling, the node is skipped,
  so re-scans do not add the date twice.
- The library page is rendered client-side, so a `MutationObserver` on `document.body` re-scans
  once per animation frame after DOM changes. Highlighting changes only the `style` attribute,
  and the observer ignores attribute changes, so it does not trigger itself.
- Adding another phrase means adding a regex anchored with `\s*$` (it is matched against the
  text before the date) and including it in the check in `processTextNode`.
- Dates are parsed as local dates and checked for being real calendar dates (`02/30/2027` is
  rejected).

## Development

- Load it with `chrome://extensions`, Developer mode, then Load unpacked on the repo root.
  After editing, click reload on the extension card and refresh the library page.
- There is no build and no test suite. To test logic quickly, run `content.js` against a mock
  page in jsdom; install jsdom outside the repo, since the repo has no package.json.
- If Humble changes its markup, the things most likely to break are the `REVEAL_RE` /
  `EXPIRED_RE` wording and the `divide-informational-secondary` class name, both constants at the top of
  `content.js`.
