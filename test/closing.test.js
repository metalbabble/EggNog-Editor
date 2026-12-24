const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, MOD, launch, menu, stubDialogs, asked, until, sandbox } = require('./helpers');

const options = { timeout: 50_000 };

test('new files, the language picker and unsaved work', options, async (t) => {
  const box = sandbox();
  const { app, page, errors, snap, text, status } = await launch(t, box.data, [box.file('workshop.js')]);

  // New file, language picker, Save As.
  await menu(app, 'File', 'New File');
  await until(async () => (await page.locator('.tab').count()) === 2, 'new tab');
  await page.keyboard.type('select 1;');
  await page.click('#st-lang');
  await page.keyboard.type('sql');
  await page.keyboard.press('Enter');
  await until(async () => (await status('st-lang')) === 'SQL', 'picker');
  await stubDialogs(app, { save: box.file('new.sql') });
  await menu(app, 'File', 'Save');
  // The file appears a moment before its contents do, so wait for the contents.
  await until(() => fs.existsSync(box.file('new.sql')) && fs.readFileSync(box.file('new.sql'), 'utf8') === 'select 1;', 'save as');

  // Closing the window with unsaved work asks; Cancel keeps everything open.
  await page.locator('.editor:not([hidden]) .cm-content').click();
  await page.keyboard.press(`${MOD}+a`);
  await page.keyboard.type('unsaved');
  await stubDialogs(app, { boxes: [2, 1] });
  await menu(app, 'File', 'Close Window');
  await until(async () => (await asked(app)).length === 1, 'unsaved prompt');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.tab').count(), 2);
  assert.deepEqual(errors, []);
  const gone = page.waitForEvent('close');
  await menu(app, 'File', 'Close Window'); // this time: Don't Save
  await gone;
  assert.equal(fs.readFileSync(box.file('new.sql'), 'utf8'), 'select 1;');
  const saved = JSON.parse(fs.readFileSync(path.join(box.data, 'eggnog-settings.json'), 'utf8'));
  assert.equal(saved.openFiles.length, 2);
});
