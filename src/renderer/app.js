import './app.css';
import * as commands from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { findNext, findPrevious, gotoLine, openSearchPanel, selectNextOccurrence } from '@codemirror/search';
import { EditorView } from '@codemirror/view';
import { createEditor, kindAt, languageFor, languageNamed, languages } from './editor.js';
import { countdownLabel, review } from './rules.js';
import { Lights, Snow, flySleigh, playJingle } from './festive.js';
import { bigMug, mug, present, sleighArt } from './art.js';

const api = window.eggnog;
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const basename = (file) => file.split(/[\\/]/).pop();

const tabs = [];
let active = null;
let settings;
let gift;
let untitledCount = 0;

const snow = new Snow($('snow'));
const lights = new Lights($('lights'));

// ---------- tabs ----------

function addTab({ path = null, name, text = '', encoding = 'UTF-8', eol = api.platform === 'win32' ? '\r\n' : '\n', mtime = null }) {
  const host = el('div', { className: 'editor', hidden: true });
  $('editors').append(host);
  const tab = { path, name: path ? basename(path) : name, encoding, eol, savedEol: eol, mtime, host, language: null, dirty: false };
  tab.editor = createEditor({
    text,
    wrap: settings.wrap,
    dark: settings.theme !== 'eggnog',
    parent: host,
    onUpdate: (update) => onEditorUpdate(tab, update),
  });
  tab.view = tab.editor.view;
  tab.savedDoc = tab.view.state.doc;
  tabs.push(tab);
  detectLanguage(tab);
  activate(tab);
  return tab;
}

function newTab() {
  untitledCount++;
  return addTab({ name: untitledCount === 1 ? 'Untitled' : `Untitled ${untitledCount}` });
}

function activate(tab) {
  active = tab;
  for (const t of tabs) t.host.hidden = t !== tab;
  $('welcome').hidden = Boolean(tab);
  renderTabs();
  renderStatus();
  reviewNow();
  if (tab) {
    tab.view.requestMeasure();
    tab.view.focus();
  } else renderWelcome();
}

function refreshDirty(tab) {
  const dirty = tab.eol !== tab.savedEol || !tab.view.state.doc.eq(tab.savedDoc);
  if (dirty === tab.dirty) return;
  tab.dirty = dirty;
  renderTabs();
}

function onEditorUpdate(tab, update) {
  if (!tab.view) return; // still being constructed
  if (update.docChanged) {
    refreshDirty(tab);
    scheduleReview();
    if (update.transactions.some((tr) => tr.isUserEvent('input') || tr.isUserEvent('delete'))) onKeystroke(tab);
  }
  if (tab === active && (update.docChanged || update.selectionSet)) renderPosition();
}

async function detectLanguage(tab) {
  await setLanguage(tab, tab.path ? languageFor(basename(tab.path)) : null);
}

async function setLanguage(tab, description) {
  tab.language = description?.name ?? null;
  try {
    await tab.editor.setLanguage(description);
  } catch (err) {
    console.error('Language failed to load', err);
    tab.language = null;
  }
  if (tab === active) {
    renderStatus();
    scheduleReview(150); // give the parser a moment to find the comments
  }
}

// ---------- files ----------

async function openPath(path) {
  const existing = tabs.find((t) => t.path === path);
  if (existing) return activate(existing);
  const file = await api.readFile(path);
  if (file.error) return api.showError(`Could not open ${basename(path)}`, file.error);
  const again = tabs.find((t) => t.path === path); // opened twice while we were reading
  if (again) return activate(again);
  addTab(file);
  if (file.mixedEol) say(`Mixed line endings found. Saving will make them all ${eolName(file.eol)}.`, 8000);
}

async function openFiles() {
  for (const path of await api.pickOpen()) await openPath(path);
}

async function save(tab, { as = false } = {}) {
  if (!tab) return false;
  let path = tab.path;
  if (as || !path) {
    path = await api.pickSave(tab.path ?? `${tab.name}.txt`);
    if (!path) return false;
    if (tabs.some((t) => t !== tab && t.path === path)) {
      await api.showError(`${basename(path)} is open in another tab`, 'Close that tab first, or pick a different name.');
      return false;
    }
  } else if (tab.mtime !== null) {
    const onDisk = await api.statFile(path);
    if (onDisk !== null && onDisk !== tab.mtime && !(await api.askOverwrite(tab.name))) return false;
  }

  const doc = tab.view.state.doc;
  const eol = tab.eol;
  const result = await api.saveFile({ path, text: doc.sliceString(0, doc.length, '\n'), encoding: tab.encoding, eol });
  if (result.error) {
    await api.showError(`Could not save ${basename(path)}`, result.error);
    return false;
  }
  const renamed = path !== tab.path;
  Object.assign(tab, { path, name: basename(path), mtime: result.mtime, savedDoc: doc, savedEol: eol });
  if (result.encoding !== tab.encoding) {
    say(`Saved as ${result.encoding}, because ${tab.encoding} can't hold every character in here.`, 8000);
    tab.encoding = result.encoding;
  } else celebrateSave(tab);
  refreshDirty(tab);
  renderTabs();
  if (renamed) await detectLanguage(tab);
  else if (tab === active) renderStatus();
  return true;
}

/** Resolves true when it is safe to throw the tab's contents away. */
async function settle(tab) {
  if (!tab.dirty) return true;
  activate(tab);
  const answer = await api.askUnsaved(tab.name);
  if (answer === 'save') return save(tab);
  return answer === 'discard';
}

async function closeTab(tab) {
  if (!tab || tab.closing) return;
  tab.closing = true;
  const ok = await settle(tab);
  tab.closing = false;
  if (!ok) return;
  const index = tabs.indexOf(tab);
  tabs.splice(index, 1);
  tab.view.destroy();
  tab.host.remove();
  if (active === tab || !active) activate(tabs[Math.min(index, tabs.length - 1)] ?? null);
  else renderTabs();
}

let closingWindow = false;
async function closeWindow() {
  if (closingWindow) return;
  closingWindow = true;
  for (const tab of [...tabs]) {
    if (!(await settle(tab))) {
      closingWindow = false;
      return api.finishClose({ ok: false });
    }
  }
  return api.finishClose({ ok: true, openFiles: tabs.map((t) => t.path).filter(Boolean) });
}

// Pick up edits made by other programs (git checkout, formatters...) when we come back.
async function checkDisk() {
  for (const tab of [...tabs]) {
    if (!tab.path || tab.dirty) continue;
    const mtime = await api.statFile(tab.path);
    if (mtime === null || mtime === tab.mtime) continue;
    const file = await api.readFile(tab.path);
    if (file.error || tab.dirty || !tabs.includes(tab)) continue;
    const { state } = tab.view;
    const anchor = Math.min(state.selection.main.anchor, file.text.length);
    Object.assign(tab, { mtime: file.mtime, encoding: file.encoding, eol: file.eol, savedEol: file.eol });
    tab.view.dispatch({ changes: { from: 0, to: state.doc.length, insert: file.text }, selection: { anchor } });
    tab.savedDoc = tab.view.state.doc;
    refreshDirty(tab);
    renderStatus();
    say(`${tab.name} changed on disk, so it was reloaded.`);
  }
}

// ---------- rendering ----------

function renderTabs() {
  $('tabs').replaceChildren(...tabs.map((tab) => {
    const open = el('button', { type: 'button', className: 'tab-name', textContent: tab.name, title: tab.path ?? 'Not saved yet', onclick: () => activate(tab) });
    open.setAttribute('role', 'tab');
    open.setAttribute('aria-selected', String(tab === active));
    const close = el('button', { type: 'button', className: 'tab-close', textContent: '×', title: 'Close', onclick: () => closeTab(tab) });
    close.setAttribute('aria-label', `Close ${tab.name}${tab.dirty ? ' (unsaved)' : ''}`);
    const node = el('div', { className: `tab${tab === active ? ' active' : ''}${tab.dirty ? ' dirty' : ''}` }, open, close);
    node.onauxclick = (e) => { if (e.button === 1) closeTab(tab); };
    return node;
  }));
  $('tabs').querySelector('.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  const dirty = Boolean(active?.dirty);
  const title = active ? `${dirty && api.platform !== 'darwin' ? '• ' : ''}${active.name} - EggNog Editor` : 'EggNog Editor';
  document.title = title;
  api.setTitle({ title, file: active?.path, dirty: tabs.some((t) => t.dirty) });
}

const eolName = (eol) => ({ '\n': 'LF', '\r\n': 'CRLF', '\r': 'CR' })[eol];

function renderStatus() {
  const unit = active?.view.state.facet(indentUnit);
  $('st-eol').textContent = active ? eolName(active.eol) : '';
  $('st-encoding').textContent = active?.encoding ?? '';
  $('st-indent').textContent = !active ? '' : unit === '\t' ? 'Tabs' : `${unit.length} spaces`;
  $('st-lang').textContent = active ? active.language ?? 'Plain text' : '';
  $('st-countdown').textContent = settings.humbug ? '' : countdownLabel();
  renderPosition();
}

function renderPosition() {
  if (!active) { $('st-pos').textContent = ''; return; }
  const { doc, selection } = active.view.state;
  const line = doc.lineAt(selection.main.head);
  const selected = selection.ranges.reduce((n, r) => n + r.to - r.from, 0);
  const cursors = selection.ranges.length > 1 ? `, ${selection.ranges.length} cursors` : '';
  $('st-pos').textContent = `Ln ${line.number}, Col ${selection.main.head - line.from + 1}${selected ? ` (${selected} selected)` : ''}${cursors}`;
}

let sayTimer = 0;
function say(message, ms = 3500) {
  clearTimeout(sayTimer);
  $('st-message').textContent = message;
  sayTimer = setTimeout(() => { $('st-message').textContent = ''; }, ms);
}

function renderWelcome() {
  const key = api.platform === 'darwin' ? '⌘' : 'Ctrl+';
  const host = $('welcome');
  host.innerHTML = bigMug;
  host.append(
    el('h1', { textContent: 'EggNog Editor' }),
    el('p', { textContent: 'Fresh code, a pinch of nutmeg.' }),
    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'big-button primary', textContent: 'New file', title: `${key}N`, onclick: newTab }),
      el('button', { type: 'button', className: 'big-button', textContent: 'Open…', title: `${key}O`, onclick: openFiles })),
  );
  const recent = settings.recent.slice(0, 5);
  if (recent.length) {
    host.append(el('ul', { className: 'recent' }, ...recent.map((file) =>
      el('li', {}, el('button', { type: 'button', title: file, onclick: () => openPath(file) },
        basename(file), el('span', { textContent: `\u200e${file.slice(0, -basename(file).length - 1)}` }))))));
  }
}

// ---------- Santa's list ----------

let reviewTimer = 0;
function scheduleReview(ms = 450) {
  clearTimeout(reviewTimer);
  reviewTimer = setTimeout(reviewNow, ms);
}

function reviewNow() {
  clearTimeout(reviewTimer);
  const host = $('list');
  const badge = $('st-verdict');
  if (!active) {
    host.hidden = true;
    badge.textContent = '';
    return;
  }
  const { state } = active.view;
  const result = review(state.doc.toString(), active.language, kindAt(state));
  const { naughty, nice, verdict } = result;
  badge.textContent = verdict && !settings.humbug ? verdict.label : '';
  badge.dataset.level = verdict?.level ?? '';
  host.hidden = !settings.list;
  if (host.hidden) return;

  const scroll = host.querySelector('.list-body')?.scrollTop ?? 0;
  const line = el('p', { className: 'list-verdict', textContent: verdict?.label ?? (result.tooBig ? 'Too long to check twice' : 'Nothing written yet') });
  line.dataset.level = verdict?.level ?? '';
  const body = el('div', { className: 'list-body' });
  if (naughty.length) {
    body.append(el('h3', { textContent: 'Naughty' }), el('ul', { className: 'naughty' }, ...naughty.map((n) => {
      const number = state.doc.lineAt(Math.min(n.pos, state.doc.length)).number;
      const button = el('button', { type: 'button', title: `Go to line ${number}`, onclick: () => jumpTo(n.pos) },
        el('span', { className: 'mark', textContent: '✗' }), el('span', { textContent: n.say }), el('span', { className: 'where', textContent: `Ln ${number}` }));
      return el('li', {}, button);
    })));
  }
  if (nice.length) {
    body.append(el('h3', { textContent: 'Nice' }), el('ul', { className: 'nice' }, ...nice.map((text) =>
      el('li', {}, el('span', {}, el('span', { className: 'mark', textContent: '✓' }), text)))));
  }
  if (!naughty.length && !nice.length) {
    body.append(el('p', { className: 'list-empty', textContent: result.tooBig ? 'This file is over a million characters.' : 'Start typing. He is making a list.' }));
  }
  host.replaceChildren(el('div', { className: 'list-head' }, el('h2', { textContent: "Santa's List" }), line), body);
  body.scrollTop = scroll;
}

function jumpTo(pos) {
  const { view } = active;
  const at = Math.min(pos, view.state.doc.length);
  view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) });
  view.focus();
}

// ---------- cheer ----------

const SIPS = 400; // keystrokes per mug
let poured = 0;

function renderMug() {
  $('mug').style.setProperty('--level', Math.min(1, poured / SIPS));
  $('mug').classList.toggle('full', poured >= SIPS);
  $('mug').title = poured >= SIPS ? 'Your eggnog is ready. Click to drink it.' : `Eggnog: ${Math.floor((poured / SIPS) * 100)}% poured. Keep typing.`;
  $('mug').setAttribute('aria-label', $('mug').title);
}

function onKeystroke(tab) {
  if (settings.humbug) return;
  if (settings.lights) lights.pulse();
  if (poured < SIPS && ++poured === SIPS) say('Your eggnog is ready. Take a sip and stretch.', 8000);
  renderMug();
  const { head } = tab.view.state.selection.main;
  if (tab.view.state.sliceDoc(Math.max(0, head - 6), head).toLowerCase() === 'hohoho') flySleigh($('sky'), sleighArt);
}

function drink() {
  if (poured >= SIPS) {
    poured = 0;
    say('Delicious. Refilling…');
    renderMug();
  } else say(`${SIPS - poured} more keystrokes until this mug is full.`);
}

function celebrateSave(tab) {
  if (settings.humbug) return say(`Saved ${tab.name}`);
  if (settings.jingle) playJingle(3);
  const clean = tab !== active || ['nice', 'mostly'].includes($('st-verdict').dataset.level);
  return say(clean ? `Saved ${tab.name}. Santa approves.` : `Saved ${tab.name}. Santa has notes.`);
}

function showGift() {
  const dialog = $('gift');
  if (dialog.open) return;
  const to = gift.to?.trim();
  const from = gift.from?.trim();
  const tag = el('span', { className: 'gift-tag' }, `To: ${to || 'You'}`);
  if (from) tag.append(el('br'), `From: ${from}`);
  const wrap = el('button', { type: 'button', className: 'gift-wrap' });
  wrap.innerHTML = present;
  wrap.append(tag, el('span', { className: 'gift-hint', textContent: 'Click to unwrap' }));
  wrap.onclick = () => {
    wrap.classList.add('open');
    wrap.disabled = true;
    playJingle();
    const start = el('button', { type: 'button', className: 'big-button primary', textContent: 'Start writing', onclick: () => dialog.close() });
    const card = el('div', { className: 'gift-card' });
    card.innerHTML = bigMug;
    card.append(el('h1', { textContent: to ? `Merry Christmas, ${to}!` : 'Merry Christmas!' }), el('p', { textContent: gift.message || 'You have been given EggNog Editor.' }));
    if (from) card.append(el('p', { className: 'from', textContent: from }));
    card.append(start);
    dialog.append(card);
    start.focus({ preventScroll: true });
    // The dialog sits above everything else, so the sleigh needs a sky inside it.
    const sky = el('div', { className: 'gift-sky' });
    dialog.append(sky);
    setTimeout(() => flySleigh(sky, sleighArt), 900);
  };
  dialog.replaceChildren(wrap);
  dialog.onclose = () => {
    dialog.replaceChildren();
    api.setSettings({ giftOpened: true });
    active?.view.focus();
  };
  dialog.showModal();
}

// ---------- language picker ----------

function pickLanguage() {
  if (!active) return;
  const target = active;
  const input = $('picker-input');
  const list = $('picker-options');
  const names = ['Plain text', ...languages.map((l) => l.name).sort((a, b) => a.localeCompare(b))];
  let shown = [];
  let index = 0;
  const choose = (name) => {
    $('picker').close();
    setLanguage(target, languageNamed(name));
    target.view.focus();
  };
  const render = () => {
    list.replaceChildren(...shown.map((name, i) => {
      const li = el('li', { textContent: name, onclick: () => choose(name) });
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === index));
      return li;
    }));
    list.children[index]?.scrollIntoView({ block: 'nearest' });
  };
  input.oninput = () => {
    const q = input.value.trim().toLowerCase();
    shown = names.filter((n) => n.toLowerCase().includes(q));
    shown.sort((a, b) => Number(b.toLowerCase().startsWith(q)) - Number(a.toLowerCase().startsWith(q)));
    index = 0;
    render();
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && shown[index]) { e.preventDefault(); choose(shown[index]); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      index = Math.max(0, Math.min(shown.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)));
      render();
    }
  };
  input.value = '';
  list.setAttribute('role', 'listbox');
  $('picker').showModal();
  input.oninput();
}

// ---------- commands from the menu ----------

/** Runs an editor command, or the browser's own version when a text box has focus. */
function edit(command, native) {
  return () => {
    const focused = document.activeElement;
    if (native && focused instanceof HTMLInputElement) document.execCommand(native);
    else if (active) {
      command(active.view);
      if (!(document.activeElement instanceof HTMLInputElement)) active.view.focus();
    }
  };
}

function step(by) {
  if (tabs.length) activate(tabs[(tabs.indexOf(active) + by + tabs.length) % tabs.length]);
}

function sweep(view) {
  const changes = [];
  for (let n = 1; n <= view.state.doc.lines; n++) {
    const line = view.state.doc.line(n);
    const kept = line.text.replace(/[ \t]+$/, '').length;
    if (kept < line.length) changes.push({ from: line.from + kept, to: line.to });
  }
  view.dispatch({ changes, userEvent: 'format' });
  say(changes.length ? `Swept ${changes.length} line${changes.length > 1 ? 's' : ''}.` : 'Already spotless.');
}

const COMMANDS = {
  new: newTab,
  open: openFiles,
  'open-path': openPath,
  save: () => save(active),
  'save-as': () => save(active, { as: true }),
  'save-all': async () => { for (const tab of [...tabs]) if (tab.dirty && !(await save(tab))) break; },
  'close-tab': () => (active ? closeTab(active) : closeWindow()),
  'close-window': closeWindow,
  undo: edit(commands.undo, 'undo'),
  redo: edit(commands.redo, 'redo'),
  'select-all': edit(commands.selectAll, 'selectAll'),
  'toggle-comment': edit(commands.toggleComment),
  'duplicate-line': edit(commands.copyLineDown),
  'line-up': edit(commands.moveLineUp),
  'line-down': edit(commands.moveLineDown),
  sweep: edit(sweep),
  find: edit(openSearchPanel),
  'find-next': edit(findNext),
  'find-previous': edit(findPrevious),
  'select-next': edit(selectNextOccurrence),
  'goto-line': edit(gotoLine),
  language: pickLanguage,
  'next-tab': () => step(1),
  'previous-tab': () => step(-1),
  sleigh: () => flySleigh($('sky'), sleighArt),
  gift: showGift,
};

// ---------- settings ----------

function applySettings(next) {
  const before = settings;
  settings = next;
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.humbug = String(settings.humbug);
  root.style.setProperty('--code-size', `${settings.fontSize}px`);
  $('lights').hidden = settings.humbug || !settings.lights;
  $('mug').hidden = settings.humbug;
  snow.set(settings.snow && !settings.humbug);
  for (const tab of tabs) {
    if (before?.wrap !== settings.wrap) tab.editor.setWrap(settings.wrap);
    if (before?.theme !== settings.theme) tab.editor.setDark(settings.theme !== 'eggnog');
    tab.view.requestMeasure();
  }
  renderStatus();
  reviewNow();
  if (!active) renderWelcome();
}

// ---------- start ----------

$('mug').innerHTML = mug('mug-clip');
$('mug').onclick = drink;
$('new-tab').onclick = newTab;
$('st-pos').onclick = COMMANDS['goto-line'];
$('st-lang').onclick = pickLanguage;
$('st-verdict').onclick = () => api.setSettings({ list: !settings.list });
$('st-eol').onclick = () => {
  active.eol = active.eol === '\n' ? '\r\n' : '\n';
  refreshDirty(active);
  renderStatus();
};
$('welcome').ondblclick = (e) => { if (e.target === $('welcome')) newTab(); };

addEventListener('focus', checkDisk);
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }, true);
addEventListener('drop', async (e) => {
  const files = [...(e.dataTransfer?.files ?? [])];
  if (!files.length) return;
  e.preventDefault();
  e.stopPropagation();
  for (const path of files.map(api.pathForFile)) if (path) await openPath(path);
}, true);
setInterval(renderStatus, 60_000); // keeps the countdown honest past midnight

// Commands wait their turn until the first files are back on screen.
let started;
const start = new Promise((resolve) => { started = resolve; });
api.onCommand(async (name, arg) => { await start; COMMANDS[name]?.(arg); });
api.onSettings(applySettings);

(async () => {
  const boot = await api.ready();
  gift = boot.gift;
  applySettings(boot.settings);
  renderMug();
  activate(null);
  for (const path of boot.reopen) await openPath(path);
  started();
  if (gift.enabled && !settings.giftOpened) showGift();
})();
