// Drives the real app. Set EGGNOG_APP to a packaged executable to test that instead.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright-core');

const root = path.join(__dirname, '..');
const shots = process.env.EGGNOG_SHOTS;
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';

async function launch(t, userData, files = []) {
  const packaged = process.env.EGGNOG_APP;
  const app = await _electron.launch({
    executablePath: packaged || require('electron'),
    args: packaged ? files : [root, ...files],
    env: { ...process.env, EGGNOG_USER_DATA: userData },
  });
  // A failed check must not leave the app (and so the test runner) running.
  const child = app.process();
  t.after(() => child.kill('SIGKILL'));
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => document.documentElement.dataset.theme);
  const snap = (name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`) });
  const text = () => page.locator('.editor:not([hidden]) .cm-content').innerText();
  const status = (id) => page.locator(`#${id}`).innerText();
  return { app, page, errors, snap, text, status };
}

const menu = (app, ...labels) =>
  app.evaluate(({ Menu, BrowserWindow }, names) => {
    let items = Menu.getApplicationMenu().items;
    let item;
    for (const name of names) {
      item = items.find((i) => i.label.replace('&', '') === name);
      items = item.submenu?.items;
    }
    item.click(undefined, BrowserWindow.getAllWindows()[0]);
  }, labels);

/** Answers the next native dialogs, in order, and records what was asked. */
const stubDialogs = (app, { boxes = [], save, open }) =>
  app.evaluate(({ dialog }, a) => {
    globalThis.asked = [];
    dialog.showMessageBox = async (_w, o) => { globalThis.asked.push(o.message); return { response: a.boxes.shift() ?? 0 }; };
    dialog.showSaveDialog = async () => ({ canceled: !a.save, filePath: a.save });
    dialog.showOpenDialog = async () => ({ canceled: !a.open, filePaths: a.open ?? [] });
  }, { boxes, save, open });

const asked = (app) => app.evaluate(() => globalThis.asked);
const until = async (fn, what) => {
  for (let i = 0; i < 60; i++) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`Timed out: ${what}`);
};

function sandbox({ gift = false } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eggnog-')));
  fs.cpSync(path.join(root, 'samples'), path.join(dir, 'files'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'data'));
  if (!gift) fs.writeFileSync(path.join(dir, 'data/eggnog-settings.json'), JSON.stringify({ giftOpened: true }));
  return { dir, data: path.join(dir, 'data'), file: (n) => path.join(dir, 'files', n) };
}

module.exports = { root, MOD, launch, menu, stubDialogs, asked, until, sandbox };
