// Humble Dates: annotates "Please reveal your key before mm/dd/yyyy" and
// "Key expired on mm/dd/yyyy" with a readable date, and highlights keys that
// must be revealed within four months.
(() => {
  'use strict';

  // Phrases that come directly before a date we annotate. Only the "reveal"
  // phrase (an unrevealed key with a future deadline) triggers highlighting.
  const REVEAL_RE = /reveal your key before\s*$/i;
  const EXPIRED_RE = /key expired on\s*$/i;
  const DATE_RE = /(\d{2})\/(\d{2})\/(\d{4})/;
  const CONTAINER_CLASS = 'divide-informational-secondary';
  const HIGHLIGHT_COLOUR = '#e65100'; // deep orange
  const READABLE_CLASS = 'humble-dates-readable';
  const WARNING_MONTHS = 4;

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  function ordinal(n) {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
      case 1: return `${n}st`;
      case 2: return `${n}nd`;
      case 3: return `${n}rd`;
      default: return `${n}th`;
    }
  }

  // Parse "mm/dd/yyyy" into a local Date, or null if not a real calendar date.
  function parseDate(month, day, year) {
    const m = Number(month);
    const d = Number(day);
    const y = Number(year);
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
      return null;
    }
    return date;
  }

  function formatReadable(date) {
    return `${ordinal(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }

  // True if the date is on or before today + WARNING_MONTHS (includes expired dates).
  function isExpiringSoon(date) {
    const now = new Date();
    const threshold = new Date(now.getFullYear(), now.getMonth() + WARNING_MONTHS, now.getDate());
    // If today's day doesn't exist in the target month (e.g. 31st), clamp to that month's last day.
    if (threshold.getDate() !== now.getDate()) threshold.setDate(0);
    return date <= threshold;
  }

  function findContainer(el) {
    return el.closest(`.${CONTAINER_CLASS}`);
  }

  // Does the text following the date begin with "."? Looks past an empty
  // remainder to the next sibling (or the wrapper's next sibling).
  function startsWithFullStop(afterDate, parent) {
    let following = afterDate.nodeValue;
    if (!following.trim()) {
      const next = afterDate.nextSibling || parent.nextSibling;
      following = next ? next.textContent : '';
    }
    return /^\s*\./.test(following);
  }

  function processTextNode(textNode) {
    const parent = textNode.parentElement;
    if (!parent || parent.classList.contains(READABLE_CLASS)) return;

    // Already annotated: our span sits immediately after the date text.
    const next = textNode.nextSibling;
    if (next && next.nodeType === Node.ELEMENT_NODE && next.classList.contains(READABLE_CLASS)) return;

    const match = DATE_RE.exec(textNode.nodeValue);
    if (!match) return;

    // The phrase must come directly before the date: either in the same text
    // node, or (if the date is wrapped in its own element) just before that element.
    let before = textNode.nodeValue.slice(0, match.index);
    if (!before.trim()) {
      const prev = (textNode.previousSibling || parent.previousSibling);
      before = prev ? prev.textContent : '';
    }
    const isReveal = REVEAL_RE.test(before);
    if (!isReveal && !EXPIRED_RE.test(before)) return;

    const date = parseDate(match[1], match[2], match[3]);
    if (!date) return;

    // Split so the readable date lands directly after "mm/dd/yyyy", before the full stop.
    const afterDate = textNode.splitText(match.index + match[0].length);
    const span = document.createElement('span');
    span.className = READABLE_CLASS;
    // "Key expired on" text has no full stop of its own on the page, so add one
    // unless the text straight after the date already starts with a full stop.
    const needsFullStop = !isReveal && !startsWithFullStop(afterDate, parent);
    span.textContent = ` (${formatReadable(date)})${needsFullStop ? '.' : ''}`;
    parent.insertBefore(span, afterDate);

    if (isReveal && isExpiringSoon(date)) {
      const container = findContainer(parent);
      if (container) container.style.backgroundColor = HIGHLIGHT_COLOUR;
    }
  }

  function scan(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (DATE_RE.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(processTextNode);
  }

  // The library is a client-rendered app, so content appears after load and
  // changes on navigation. Re-scan (debounced) whenever the DOM changes.
  let pending = false;
  function scheduleScan() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      scan(document.body);
    });
  }

  scan(document.body);
  new MutationObserver(scheduleScan).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
