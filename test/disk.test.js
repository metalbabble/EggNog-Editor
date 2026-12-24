const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, MOD, launch, menu, stubDialogs, asked, until, sandbox } = require('./helpers');

const options = { timeout: 50_000 };

test('edits made by other programs are respected', options, async (t) => {
  const box = sandbox();
  const { app, page, errors, snap, text, status } = await launch(t, box.data, [box.file('workshop.js')]);

  await page.waitForSelector('.cm-line span[class]');
  // Someone else edits the file: ask before overwriting.
  await stubDialogs(app, { boxes: [1] });
  await page.locator('.cm-content').click();
  await page.keyboard.type('x');
  fs.writeFileSync(box.file('workshop.js'), '// newer\n');
  fs.utimesSync(box.file('workshop.js'), new Date(), new Date(Date.now() + 5000));
  await menu(app, 'File', 'Save');
  await until(async () => (await asked(app)).length === 1, 'overwrite prompt');
  assert.match((await asked(app))[0], /changed on disk/);
  assert.equal(fs.readFileSync(box.file('workshop.js'), 'utf8'), '// newer\n');
  await menu(app, 'Edit', 'Undo');
  await until(async () => (await page.locator('.tab.dirty').count()) === 0, 'clean');

  // Clean tabs follow the disk.
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await until(async () => (await text()).includes('// newer'), 'reload');
  assert.deepEqual(errors, []);
});
