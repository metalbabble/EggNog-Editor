const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, MOD, launch, menu, stubDialogs, asked, until, sandbox } = require('./helpers');

const options = { timeout: 50_000 };

test('editing, finding, replacing and saving', options, async (t) => {
  const box = sandbox();
  const { app, page, errors, snap, text, status } = await launch(t, box.data, [box.file('workshop.js')]);

  // Opened from the command line, coloured, reviewed.
  await page.waitForSelector('.cm-line span[class]');
  await until(async () => (await status('st-lang')) === 'JavaScript', 'language');
  await page.waitForSelector('.naughty li');
  const naughty = await page.locator('.naughty').innerText();
  for (const say of ['TODO', 'var?', '==', 'console.log']) assert.ok(naughty.includes(say), say);
  assert.ok((await page.locator('.cm-lineNumbers').innerText()).includes('22'));
  await page.waitForTimeout(2500);
  await snap('04-editor');

  // Clicking an entry jumps to it.
  await page.locator('.naughty button', { hasText: 'var?' }).click();
  assert.match(await status('st-pos'), /^Ln 8,/);

  // Typing marks the tab dirty; undo from the menu cleans it again.
  await page.keyboard.type('hohoho');
  assert.equal(await page.locator('.tab.dirty').count(), 1);
  await page.waitForSelector('.sleigh');
  await page.waitForTimeout(2300);
  await snap('05-sleigh');
  await menu(app, 'Edit', 'Undo');
  await until(async () => (await page.locator('.tab.dirty').count()) === 0, 'undo cleans tab');

  // Find and replace.
  await menu(app, 'Find', 'Find and Replace…');
  await page.fill('.find-input[name=search]', 'toy');
  await until(async () => /8 found|of 1\d|found/.test(await page.locator('.find-count').innerText()), 'count');
  await page.keyboard.press('Enter');
  await until(async () => / of /.test(await page.locator('.find-count').innerText()), 'current match');
  await snap('06-find');
  await page.click('[aria-label="Match case"]');
  await page.click('[aria-label="Whole word"]');
  await page.fill('.find-input[name=replace]', 'gift');
  await page.click('text="Replace all"');
  assert.ok((await text()).includes('wrapPresent(gift,'));
  assert.ok((await text()).includes('MAX_TOYS'));
  await page.fill('.find-input[name=search]', 'zzz');
  await until(async () => (await page.locator('.find-count').innerText()) === 'Not on the list', 'no matches');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.find-panel').count(), 0);

  // Save keeps the file intact apart from the edit.
  await menu(app, 'File', 'Save');
  await until(() => fs.readFileSync(box.file('workshop.js'), 'utf8').includes('wrapPresent(gift,'), 'saved');
  assert.equal(
    fs.readFileSync(box.file('workshop.js'), 'utf8'),
    fs.readFileSync(path.join(root, 'samples/workshop.js'), 'utf8').replace(/\btoy\b/g, 'gift'),
  );
  assert.deepEqual(errors, []);
});
