const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = {
  theme: 'silent-night',
  snow: true,
  lights: true,
  list: true,
  jingle: false,
  humbug: false,
  wrap: false,
  fontSize: 14,
  giftOpened: false,
  recent: [],
  openFiles: [],
  bounds: null,
};

class Settings {
  constructor(dir) {
    this.file = path.join(dir, 'eggnog-settings.json');
    this.data = { ...DEFAULTS };
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      for (const key of Object.keys(DEFAULTS)) {
        const fallback = DEFAULTS[key];
        const sameKind = fallback === null || (typeof saved[key] === typeof fallback && Array.isArray(saved[key]) === Array.isArray(fallback));
        if (key in saved && sameKind) this.data[key] = saved[key];
      }
    } catch {
      // First run, or an unreadable settings file: defaults are fine.
    }
  }

  set(patch) {
    for (const key of Object.keys(patch)) if (key in DEFAULTS) this.data[key] = patch[key];
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Could not save settings:', err.message);
    }
  }

  addRecent(file) {
    this.set({ recent: [file, ...this.data.recent.filter((f) => f !== file)].slice(0, 10) });
  }
}

module.exports = { Settings, DEFAULTS };
