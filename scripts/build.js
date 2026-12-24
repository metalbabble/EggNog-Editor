process.chdir(require('node:path').join(__dirname, '..'));
const esbuild = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'out');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);

const { metafile } = esbuild.buildSync({
  entryPoints: { app: path.join(root, 'src/renderer/app.js') },
  bundle: true,
  outdir: out,
  format: 'iife',
  target: 'chrome140',
  minify: true,
  metafile: true,
  loader: { '.woff2': 'file', '.woff': 'empty' },
  logLevel: 'info',
});
fs.copyFileSync(path.join(root, 'src/renderer/index.html'), path.join(out, 'index.html'));
const icon = path.join(root, 'build/icon.png');
if (fs.existsSync(icon)) fs.copyFileSync(icon, path.join(out, 'icon.png'));

// Everything bundled into the app gets its license notice shipped alongside it.
const packages = new Set();
for (const input of Object.keys(metafile.inputs)) {
  const match = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(input);
  if (match) packages.add(match[1]);
}
const notices = [...packages].sort().map((dir) => {
  const full = path.resolve(dir);
  const { name, version, license } = JSON.parse(fs.readFileSync(path.join(full, 'package.json'), 'utf8'));
  const file = fs.readdirSync(full).find((f) => /^(licen[cs]e|copying)/i.test(f));
  if (!file) throw new Error(`${name} has no license file to include`);
  return `${name} ${version} (${license})\n\n${fs.readFileSync(path.join(full, file), 'utf8').trim()}\n`;
});
fs.writeFileSync(
  path.join(out, 'THIRD-PARTY-NOTICES.txt'),
  `EggNog Editor is built with the open source packages below. Thank you to everyone who made them.\n` +
    `Electron and Chromium come with their own license files.\n\n${notices.join(`\n${'-'.repeat(78)}\n\n`)}`,
);
console.log(`Included license notices for ${notices.length} packages`);
