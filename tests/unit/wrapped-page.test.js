// Static checks on the CPSC 100 Wrapped page and its files, without a browser.
// The behaviour (keyboard, touch, reduced motion) is checked in tests/browser/wrapped.spec.js.
// Run: npm run test:unit
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DOCS = path.join(__dirname, '..', '..', 'docs');
const html = fs.readFileSync(path.join(DOCS, 'demos', 'wrapped.html'), 'utf8');
const engineSrc = fs.readFileSync(path.join(DOCS, 'demos', 'wrapped-engine.js'), 'utf8');
const dataSrc = fs.readFileSync(path.join(DOCS, 'demos', 'wrapped-data.js'), 'utf8');
const sidebar = fs.readFileSync(path.join(DOCS, '_sidebar.md'), 'utf8');
const E = require(path.join(DOCS, 'demos', 'wrapped-engine.js'));

const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const inline = inlineScripts[0] || '';
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';

// Visible text: drop script and style, then tags.
const visible = html
  .replace(/<style>[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '')
  .replace(/<[^>]+>/g, ' ');

test('the inline script, the engine and the data file are valid JavaScript', () => {
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(inline, { filename: 'wrapped.html' }));
  assert.doesNotThrow(() => new vm.Script(engineSrc, { filename: 'wrapped-engine.js' }));
  assert.doesNotThrow(() => new vm.Script(dataSrc, { filename: 'wrapped-data.js' }));
});

test('page basics', () => {
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(html, /<meta name="color-scheme" content="light dark">/);
  assert.match(html, /<title>CPSC 100 Wrapped \| CPSC 100<\/title>/);
  assert.match(html, /<h1 class="card-title"[^>]*>Our term, wrapped<\/h1>/);
});

test('the only scripts are the data and engine files, at the engine version', () => {
  const v = E.VERSION;
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(srcs, ['wrapped-data.js?v=' + v, 'wrapped-engine.js?v=' + v]);
  assert.match(inline, new RegExp('var ENGINE_VERSION = ' + v + ';'));
});

test('no third-party requests: no external stylesheet, font, library or http resource', () => {
  assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"/);
  assert.doesNotMatch(html, /@import/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdnjs|unpkg|jsdelivr|cdn\.tailwindcss/);
  // The only absolute http(s) in the page itself are SVG namespaces and user-facing links
  // in the data file; the page's own code loads nothing over the network.
  const httpInPage = (html.match(/http:\/\/[^"')\s]+/g) || []);
  assert.ok(httpInPage.every((u) => u.startsWith('http://www.w3.org/')), httpInPage.join(', '));
  assert.doesNotMatch(html, /\bimport\s*\(/);
});

test('uses the system font fallback stack, no Montserrat or Source Sans link', () => {
  assert.match(style, /--font:\s*"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif;/);
});

test('every control is a real button with a type, no onclick or fake buttons', () => {
  const staticButtons = [...html.matchAll(/<button\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(staticButtons.length >= 8);
  for (const b of staticButtons) assert.match(b, /type="button"/, b);
  // Buttons the script builds also carry a type.
  const scriptButtons = [...inline.matchAll(/<button\b[^>]*?>/g)].map((m) => m[0]);
  for (const b of scriptButtons) assert.match(b, /type="button"/, b);
  assert.doesNotMatch(html, /onclick=|role="button"|<div[^>]*tabindex/);
});

test('icons are inline, decorative SVG', () => {
  // The icon helper draws a stroked 24x24 SVG with aria-hidden.
  assert.match(inline, /viewBox="0 0 24 24" fill="none" stroke="currentColor"/);
  assert.match(inline, /stroke-linecap="round" stroke-linejoin="round"/);
  assert.match(inline, /aria-hidden="true">' \+ \(ICONS/);
  assert.doesNotMatch(html, /<i class="fa|icon-font|emoji/i);
});

test('reduced motion turns off every animation, count-up and the confetti', () => {
  const block = style.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n {4}\}/);
  assert.ok(block, 'no reduced-motion block');
  for (const rule of ['transition-duration: 0s !important', 'transition-delay: 0s !important',
    'animation-duration: 0s !important', 'animation-delay: 0s !important']) {
    assert.ok(block[1].includes(rule), rule);
  }
  // The script checks the setting before the count-up and confetti.
  assert.match(inline, /prefers-reduced-motion: reduce/);
  assert.match(inline, /if \(reduced\)/);
});

test('the help button, tooltip and dialog are wired up', () => {
  assert.match(html, /id="help-btn"[^>]*aria-label="Help and controls"/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /<dialog id="help">/);
  assert.match(html, /Help and controls\. Press \? anytime\./);
  assert.match(inline, /showModal/);
  // Keyboard shortcuts are advertised on the controls.
  assert.match(html, /id="back-btn"[^>]*aria-keyshortcuts="ArrowLeft"/);
  assert.match(html, /id="next-btn"[^>]*aria-keyshortcuts="ArrowRight"/);
});

test('a polite live region and keyboard map exist', () => {
  assert.match(html, /aria-live="polite" id="live"|id="live" aria-live="polite"/);
  assert.match(html, /<kbd>/);
});

test('new-tab links open safely', () => {
  // Every target=_blank the script builds pairs with rel="noopener".
  const blanks = [...inline.matchAll(/target="_blank"[^>]*>/g)].map((m) => m[0]);
  assert.ok(blanks.length >= 1);
  for (const b of inline.match(/<a href="[^"]+" target="_blank"[^>]*>/g) || []) {
    assert.match(b, /rel="noopener"/, b);
  }
});

test('the share card is drawn on a 1080 by 1920 canvas on the device', () => {
  assert.match(html, /<canvas id="share-canvas" width="1080" height="1920"/);
  assert.match(inline, /document\.fonts\.ready/);
  assert.match(inline, /navigator\.canShare/);
  assert.match(inline, /download = 'cpsc100-wrapped\.png'/);
});

test('the two credit lines appear on the page and match the engine', () => {
  assert.ok(html.includes(E.CREDIT_COVER), 'cover credit missing');
  assert.ok(html.includes(E.CREDIT_FULL), 'final credit missing');
});

test('Claude is named only in the two required credit lines', () => {
  const hits = (visible.match(/Claude/g) || []).length;
  // Cover credit and final-card credit, each names Claude once.
  assert.equal(hits, 2, 'Claude appears ' + hits + ' times in visible text');
  assert.doesNotMatch(html + engineSrc + dataSrc, /chatgpt|openai|\bllm\b|handover|anthropic/i);
});

test('the teaching-team card shows local same-origin photos, no third-party image host', () => {
  // The card exists and its faces are built in the inline script from local asset files.
  assert.match(html, /<section class="card" data-id="team"/);
  assert.match(html, /<div class="faces" id="team-faces">/);
  assert.match(inline, /'\.\.\/assets\/teaching-team\/'/);
  // Every photo named in the data file is a bare local filename, not an absolute URL.
  const photos = [...dataSrc.matchAll(/photo:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.ok(photos.length >= 1, 'no team photos found');
  for (const p of photos) {
    assert.doesNotMatch(p, /^https?:|\/\//, p);
    assert.match(p, /\.(jpg|jpeg|png|webp)$/i, p);
  }
  // The files the data points at are present in the repo.
  const dir = path.join(DOCS, 'assets', 'teaching-team');
  for (const p of photos) assert.ok(fs.existsSync(path.join(dir, p)), p + ' is missing');
});

test('student-facing copy uses curly apostrophes, no week numbers, no arrows', () => {
  // Visible markup prose: no straight-apostrophe contraction.
  const straight = (visible.match(/[A-Za-z]'[A-Za-z]/g) || []);
  assert.deepEqual(straight, [], 'straight apostrophes: ' + straight.join(', '));
  for (const src of [html, engineSrc, dataSrc]) {
    assert.doesNotMatch(src, /→/, 'arrow character');
    assert.doesNotMatch(src, /\bWeek\s+\d/i, 'week number');
    // No contraction written with a straight apostrophe inside a single-quoted string.
    assert.doesNotMatch(src, /\\'/, 'escaped straight apostrophe');
  }
});

test('no leftover debugging', () => {
  for (const src of [inline, engineSrc, dataSrc]) {
    assert.doesNotMatch(src, /console\.(log|debug)|debugger/);
  }
});

test('the sidebar links Wrapped right after Card Demos, outside the docsify router', () => {
  const lines = sidebar.split('\n');
  const i = lines.indexOf('- [Card Demos](demos/cards.html \':ignore :target=_self\')');
  assert.ok(i >= 0, 'Card Demos line moved');
  assert.equal(lines[i + 1], '- [CPSC 100 Wrapped](demos/wrapped.html \':ignore :target=_self\')');
  assert.equal(lines.filter((l) => l.includes('demos/wrapped.html')).length, 1);
});

test('the card colours are defined for light and dark themes', () => {
  // Light values.
  for (const [name, hex] of [['navy', '#002145'], ['decomp', '#F48A6C'], ['pattern', '#FBCB5D'],
    ['abstr', '#08D69E'], ['model', '#0E6E93'], ['algo', '#0A3A4B'], ['eval', '#F25C80']]) {
    assert.match(style, new RegExp('--' + name + ': ' + hex + ';'), name + ' light');
  }
  // Dark overrides exist under the theme guards.
  assert.match(style, /@media \(prefers-color-scheme: dark\)/);
  assert.match(style, /--navy: #001A38;/);
  assert.match(style, /:root\[data-theme="dark"\]/);
});
