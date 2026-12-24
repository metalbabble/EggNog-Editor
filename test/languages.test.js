const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, MOD, launch, menu, stubDialogs, asked, until, sandbox } = require('./helpers');

const options = { timeout: 50_000 };

test('languages and themes', options, async (t) => {
  const box = sandbox();
  const { app, page, errors, snap, text, status } = await launch(t, box.data, []);

  // Other languages, opened through the dialog.
  const others = { 'toys.sql': 'SQL', 'list.json': 'JSON', 'card.html': 'HTML', 'route.xml': 'XML', 'eggnog.md': 'Markdown' };
  await stubDialogs(app, { open: Object.keys(others).map(box.file) });
  await menu(app, 'File', 'Open…');
  await until(async () => (await page.locator('.tab').count()) === 5, 'tabs');
  for (const [name, lang] of Object.entries(others)) {
    await page.locator('.tab-name', { hasText: name }).click();
    await until(async () => (await status('st-lang')) === lang, lang);
    await page.waitForSelector('.editor:not([hidden]) .cm-line span[class]');
    await page.waitForTimeout(700);
    if (name === 'toys.sql') assert.ok((await page.locator('.naughty').innerText()).includes('no WHERE'));
    if (name === 'route.xml') assert.ok((await page.locator('.nice').innerText()).includes('Well-formed'));
  }

  // Themes.
  await menu(app, 'View', 'Theme', 'Eggnog (light)');
  await page.waitForTimeout(600);
  await snap('07-eggnog');
  await menu(app, 'View', 'Theme', 'Ugly Sweater (loud)');
  await page.locator('.tab-name', { hasText: 'card.html' }).click();
  await page.waitForTimeout(600);
  await snap('08-sweater');
  await menu(app, 'Holiday', 'Bah Humbug Mode');
  await until(() => page.locator('#lights').isHidden(), 'humbug');
  await snap('09-humbug');
  assert.deepEqual(errors, []);
});
