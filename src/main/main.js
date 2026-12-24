const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, screen } = require('electron');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { decode, encode } = require('./codec');
const { Settings } = require('./settings');
const { buildMenu, THEMES } = require('./menu');

const MAX_BYTES = 50 * 1024 * 1024;
const BACKGROUNDS = { 'silent-night': '#12211f', eggnog: '#fbf2dc', 'ugly-sweater': '#3a0f18' };

if (process.env.EGGNOG_USER_DATA) app.setPath('userData', process.env.EGGNOG_USER_DATA);

let settings;
let win = null;
let rendererReady = false;
let closeApproved = false;
let quitting = false;
let queued = []; // commands that arrive before the window can hear them

// ---------- talking to the window ----------

function command(name, arg) {
  if (!win) createWindow();
  if (!rendererReady) queued.push([name, arg]);
  else win.webContents.send('command', name, arg);
}

function openPath(file) {
  command('open-path', path.resolve(file));
  if (win?.isMinimized()) win.restore();
  win?.focus();
}

function change(patch) {
  settings.set(patch);
  refreshMenu();
  nativeTheme.themeSource = settings.data.theme === 'eggnog' ? 'light' : 'dark';
  win?.webContents.send('settings', settings.data);
}

function refreshMenu() {
  Menu.setApplicationMenu(buildMenu({ settings, command, change, closeWindow: () => win?.close() }));
}

function fileArgs(argv, cwd) {
  return argv
    .slice(app.isPackaged ? 1 : 2)
    .filter((a) => !a.startsWith('-'))
    .map((a) => path.resolve(cwd, a));
}

// ---------- window ----------

function savedBounds() {
  const b = settings.data.bounds;
  if (!b) return { width: 1180, height: 780 };
  const area = screen.getDisplayMatching(b).workArea;
  const visible = b.x < area.x + area.width - 80 && b.x + b.width > area.x + 80 && b.y >= area.y - 10 && b.y < area.y + area.height - 80;
  return visible ? b : { width: b.width, height: b.height };
}

function createWindow() {
  rendererReady = false;
  closeApproved = false;
  win = new BrowserWindow({
    ...savedBounds(),
    minWidth: 560,
    minHeight: 380,
    show: false,
    title: 'EggNog Editor',
    backgroundColor: BACKGROUNDS[settings.data.theme] ?? BACKGROUNDS['silent-night'],
    icon: process.platform === 'linux' ? path.join(__dirname, '../../out/icon.png') : undefined,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, spellcheck: false },
  });
  win.loadFile(path.join(__dirname, '../../out/index.html'));
  win.once('ready-to-show', () => win?.show());
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('render-process-gone', () => { rendererReady = false; });

  // The renderer knows what is unsaved, so it gets to decide whether we may close.
  win.on('close', (e) => {
    settings.set({ bounds: win.getNormalBounds() });
    if (closeApproved || !rendererReady) return;
    e.preventDefault();
    win.webContents.send('command', 'close-window');
  });
  win.on('closed', () => { win = null; rendererReady = false; });
}

// ---------- IPC ----------

const modified = async (file) => (await fs.stat(file)).mtimeMs;

const handlers = {
  'app:ready': async () => {
    rendererReady = true;
    let gift = { enabled: false };
    try {
      gift = JSON.parse(await fs.readFile(path.join(__dirname, '../../gift.json'), 'utf8'));
    } catch (err) {
      console.error('gift.json could not be read:', err.message);
    }
    const pending = queued;
    queued = [];
    // Let the reply land first so the renderer is set up before commands arrive.
    setImmediate(() => pending.forEach(([name, arg]) => win?.webContents.send('command', name, arg)));
    return { settings: settings.data, gift, themes: THEMES, reopen: settings.data.openFiles.filter((f) => existsSync(f)) };
  },

  'file:read': async (file) => {
    try {
      const stat = await fs.stat(file);
      if (stat.isDirectory()) return { error: 'That is a folder. EggNog opens files, one present at a time.' };
      if (stat.size > MAX_BYTES) return { error: 'That file is over 50 MB, which is more than this sleigh can carry.' };
      const decoded = decode(await fs.readFile(file));
      if (!decoded) return { error: 'That looks like a binary file, so it was left unopened.' };
      settings.addRecent(file);
      refreshMenu();
      return { path: file, mtime: stat.mtimeMs, ...decoded };
    } catch (err) {
      return { error: err.code === 'ENOENT' ? 'That file does not exist any more.' : err.message };
    }
  },

  'file:save': async ({ path: file, text, encoding, eol }) => {
    try {
      const out = encode(text, { encoding, eol });
      await fs.writeFile(file, out.bytes);
      settings.addRecent(file);
      refreshMenu();
      return { path: file, mtime: await modified(file), encoding: out.encoding };
    } catch (err) {
      return { error: err.message };
    }
  },

  'file:stat': (file) => modified(file).catch(() => null),

  'dialog:open': async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections', 'showHiddenFiles'] });
    return r.canceled ? [] : r.filePaths;
  },

  'dialog:save': async (defaultPath) => {
    const r = await dialog.showSaveDialog(win, { defaultPath });
    return r.canceled ? null : r.filePath;
  },

  'dialog:unsaved': async (name) => {
    const r = await dialog.showMessageBox(win, {
      type: 'warning',
      message: `Save changes to ${name}?`,
      detail: "If you don't save, your changes melt away for good.",
      buttons: ['Save', "Don't Save", 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    return ['save', 'discard', 'cancel'][r.response];
  },

  'dialog:overwrite': async (name) => {
    const r = await dialog.showMessageBox(win, {
      type: 'warning',
      message: `${name} changed on disk since you opened it.`,
      detail: 'Saving now replaces that newer version with yours.',
      buttons: ['Overwrite', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    return r.response === 0;
  },

  'dialog:error': (message, detail) =>
    dialog.showMessageBox(win, { type: 'error', message, detail, buttons: ['OK'] }).then(() => null),

  'settings:set': (patch) => change(patch),

  'window:title': ({ title, file, dirty }) => {
    win?.setTitle(title);
    if (process.platform === 'darwin') {
      win?.setRepresentedFilename(file || '');
      win?.setDocumentEdited(dirty);
    }
  },

  'window:finish-close': ({ ok, openFiles }) => {
    if (!ok) {
      quitting = false;
      return;
    }
    settings.set({ openFiles });
    closeApproved = true;
    win?.close();
    if (quitting) app.quit();
  },
};

// ---------- lifecycle ----------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  settings = new Settings(app.getPath('userData'));

  app.on('second-instance', (_e, argv, cwd) => {
    const files = fileArgs(argv, cwd);
    if (files.length) files.forEach(openPath);
    else if (!win) createWindow();
    else { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.on('open-file', (e, file) => {
    e.preventDefault();
    if (app.isReady()) openPath(file);
    else queued.push(['open-path', file]);
  });

  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin' || quitting) app.quit(); });
  app.on('activate', () => { if (!win && app.isReady()) createWindow(); });

  app.whenReady().then(() => {
    for (const [channel, fn] of Object.entries(handlers)) ipcMain.handle(channel, (_e, ...args) => fn(...args));
    app.setAboutPanelOptions({ applicationName: 'EggNog Editor', copyright: 'Made with cheer (and nutmeg).' });
    nativeTheme.themeSource = settings.data.theme === 'eggnog' ? 'light' : 'dark';
    refreshMenu();
    fileArgs(process.argv, process.cwd()).forEach((f) => queued.push(['open-path', f]));
    createWindow();
  });
}
