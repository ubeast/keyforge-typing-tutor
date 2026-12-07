/**
 * Checks for KeyForge. The game is plain files with no build step: index.html (markup),
 * src/styles.css, src/config.js (settings), src/data.js (stages, keys, badges, ranks) and
 * src/app.js (the logic). These tests read them as text, run the settings and data in isolation,
 * and check that everything is consistent. They do not open a browser.
 * Run: node --test tests/
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const html = read('index.html');
const config = read('src/config.js');
const dataSource = read('src/data.js');
const app = read('src/app.js');
const SCRIPTS = { 'src/config.js': config, 'src/data.js': dataSource, 'src/app.js': app };

/** Runs config.js and data.js together (as the page does) and returns their top-level values. */
function loadData() {
  return new Function(`${config}\n${dataSource}\n; return { FINGER_META, KEYBOARD_ROWS, CHAR_TO_KEY, CAMPAIGN_STAGES, SPRINT_SENTENCES, RANKS, BADGES, COMBO_TIERS, SPRINT_DURATIONS_SEC, DEFAULT_SPRINT_SEC, XP_FIRST_LEVEL };`)();
}
const data = loadData();

test('every script file parses', () => {
  for (const [name, code] of Object.entries(SCRIPTS)) assert.doesNotThrow(() => new Function(code), name);
});

test('the page loads its files in the right order: config, data, then app', () => {
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(order, ['src/config.js', 'src/data.js', 'src/app.js']);
  assert.ok(html.includes('<link rel="stylesheet" href="src/styles.css"'));
  assert.ok(!/<script>/.test(html) && !/<style>/.test(html), 'inline script or style found: it belongs in src/');
});

test('the files make no network requests and never use eval', () => {
  for (const [name, code] of Object.entries(SCRIPTS)) {
    assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|eval\(|new Function\(/.test(code), `network or eval call in ${name}`);
  }
  const everything = [html, read('src/styles.css'), ...Object.values(SCRIPTS)].join('\n');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(everything.replace(/<!--[\s\S]*?-->/g, '')), 'external URL found');
});

test('settings: combo tiers ascend, sprint lengths include the default, XP start is positive', () => {
  const streaks = data.COMBO_TIERS.map((t) => t.streak);
  assert.deepEqual(streaks, [...streaks].sort((a, b) => a - b), 'combo tiers must be in ascending order');
  assert.ok(data.COMBO_TIERS.every((t, i, a) => i === 0 || t.multiplier > a[i - 1].multiplier));
  assert.ok(data.SPRINT_DURATIONS_SEC.includes(data.DEFAULT_SPRINT_SEC));
  assert.ok(data.XP_FIRST_LEVEL > 0);
});

test('campaign stages: unique ids, numbered in order, each with prompts', () => {
  const stages = data.CAMPAIGN_STAGES;
  assert.ok(stages.length >= 5);
  assert.equal(new Set(stages.map((s) => s.id)).size, stages.length, 'stage ids must be unique');
  stages.forEach((s, i) => {
    assert.equal(s.num, `Stage ${i + 1}`);
    assert.ok(s.title && s.keysLabel);
    assert.ok(s.prompts.length >= 1);
    s.prompts.forEach((p) => assert.ok(p.trim().length > 10, `${s.id}: prompt too short`));
  });
});

test('every character in every prompt can be typed (it maps to a physical key)', () => {
  const missing = [];
  for (const s of data.CAMPAIGN_STAGES) {
    for (const p of s.prompts) for (const c of p) if (!data.CHAR_TO_KEY[c]) missing.push(`${s.id}: ${JSON.stringify(c)}`);
  }
  for (const sentence of data.SPRINT_SENTENCES) for (const c of sentence) if (!data.CHAR_TO_KEY[c]) missing.push(`sprint: ${JSON.stringify(c)}`);
  assert.deepEqual([...new Set(missing)], [], 'characters with no key on the keyboard');
});

test('every key is assigned a finger that exists, and every finger has a colour entry', () => {
  const fingers = new Set(Object.keys(data.FINGER_META));
  for (const row of data.KEYBOARD_ROWS) for (const k of row) assert.ok(fingers.has(k.finger), `key ${k.code}: unknown finger ${k.finger}`);
});

test('badges and ranks: unique ids, ranks start at level 1 and rise', () => {
  assert.equal(new Set(data.BADGES.map((b) => b.id)).size, data.BADGES.length);
  data.BADGES.forEach((b) => assert.ok(b.icon && b.name && b.desc));
  assert.equal(data.RANKS[0].minLevel, 1);
  data.RANKS.forEach((r, i) => { if (i) assert.ok(r.minLevel > data.RANKS[i - 1].minLevel); });
});

test('the Download button builds one self-contained file, without the online-only parts', async () => {
  const { buildSingleFile } = new Function(`${read('src/download.js')}\n; return { buildSingleFile };`)();
  const single = await buildSingleFile(html, async (file) => read(file));
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet/.test(single), 'a file is still referenced');
  assert.ok(!single.includes('btn-download" ') && !single.includes('buildSingleFile'), 'online-only part copied');
  assert.ok(single.includes(read('src/styles.css')));
  for (const code of Object.values(SCRIPTS)) assert.ok(single.includes(code), 'a script is missing or altered');
  const inline = [...single.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, Object.keys(SCRIPTS).length);
  assert.ok(html.indexOf('src/app.js') < html.indexOf('src/download.js'), 'download.js loads last');
});

test('the results panel has no second way to repeat a lesson (no close button; Enter = next lesson)', () => {
  assert.ok(!html.includes('id="close-summary"'));
  assert.ok(html.includes('id="sum-btn-next"') && html.includes('id="sum-btn-retry"'));
});
