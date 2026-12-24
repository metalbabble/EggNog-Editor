const { Menu, app, shell } = require('electron');
const path = require('node:path');

const THEMES = [
  ['silent-night', 'Silent Night (dark)'],
  ['eggnog', 'Eggnog (light)'],
  ['ugly-sweater', 'Ugly Sweater (loud)'],
];

function buildMenu({ settings, command, change, closeWindow }) {
  const s = settings.data;
  const isMac = process.platform === 'darwin';
  const cmd = (label, name, accelerator, extra = {}) => ({ label, accelerator, click: () => command(name), ...extra });
  const toggle = (label, key, extra = {}) => ({
    label,
    type: 'checkbox',
    checked: s[key],
    click: () => change({ [key]: !s[key] }),
    ...extra,
  });
  const sep = { type: 'separator' };
  const zoom = (by) => () => change({ fontSize: Math.min(32, Math.max(9, s.fontSize + by)) });

  const recent = s.recent.length
    ? [
        ...s.recent.map((file) => ({
          label: `${path.basename(file)}  (${path.dirname(file)})`,
          click: () => command('open-path', file),
        })),
        sep,
        { label: 'Clear Recent Files', click: () => change({ recent: [] }) },
      ]
    : [{ label: 'No recent files', enabled: false }];

  return Menu.buildFromTemplate([
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: '&File',
      submenu: [
        cmd('New File', 'new', 'CmdOrCtrl+N'),
        cmd('Open…', 'open', 'CmdOrCtrl+O'),
        { label: 'Open Recent', submenu: recent },
        sep,
        cmd('Save', 'save', 'CmdOrCtrl+S'),
        cmd('Save As…', 'save-as', 'CmdOrCtrl+Shift+S'),
        cmd('Save All', 'save-all', 'CmdOrCtrl+Alt+S'),
        sep,
        cmd('Close Tab', 'close-tab', 'CmdOrCtrl+W'),
        { label: 'Close Window', accelerator: 'CmdOrCtrl+Shift+W', click: closeWindow },
        ...(isMac ? [] : [sep, { role: 'quit' }]),
      ],
    },
    {
      label: '&Edit',
      submenu: [
        cmd('Undo', 'undo', 'CmdOrCtrl+Z'),
        cmd('Redo', 'redo', isMac ? 'Cmd+Shift+Z' : 'Ctrl+Y'),
        sep,
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        cmd('Select All', 'select-all', 'CmdOrCtrl+A'),
        sep,
        cmd('Toggle Comment', 'toggle-comment', 'CmdOrCtrl+/'),
        cmd('Duplicate Line', 'duplicate-line', 'Shift+Alt+Down'),
        cmd('Move Line Up', 'line-up', 'Alt+Up'),
        cmd('Move Line Down', 'line-down', 'Alt+Down'),
        cmd('Sweep Trailing Whitespace', 'sweep'),
      ],
    },
    {
      label: 'F&ind',
      submenu: [
        cmd('Find and Replace…', 'find', 'CmdOrCtrl+F'),
        cmd('Find Next', 'find-next', isMac ? 'Cmd+G' : 'F3'),
        cmd('Find Previous', 'find-previous', isMac ? 'Cmd+Shift+G' : 'Shift+F3'),
        cmd('Select Next Occurrence', 'select-next', 'CmdOrCtrl+D'),
        sep,
        cmd('Go to Line…', 'goto-line', 'Ctrl+G'),
      ],
    },
    {
      label: '&View',
      submenu: [
        {
          label: 'Theme',
          submenu: THEMES.map(([id, label]) => ({
            label,
            type: 'radio',
            checked: s.theme === id,
            click: () => change({ theme: id }),
          })),
        },
        cmd('Language…', 'language', 'CmdOrCtrl+Shift+L'),
        toggle('Word Wrap', 'wrap', { accelerator: 'Alt+Z' }),
        sep,
        { label: 'Bigger Text', accelerator: 'CmdOrCtrl+Plus', click: zoom(1) },
        { label: 'Bigger Text', accelerator: 'CmdOrCtrl+=', visible: false, click: zoom(1) },
        { label: 'Smaller Text', accelerator: 'CmdOrCtrl+-', click: zoom(-1) },
        { label: 'Reset Text Size', accelerator: 'CmdOrCtrl+0', click: () => change({ fontSize: 14 }) },
        sep,
        cmd('Next Tab', 'next-tab', 'Ctrl+Tab'),
        cmd('Previous Tab', 'previous-tab', 'Ctrl+Shift+Tab'),
        sep,
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]),
      ],
    },
    {
      label: '&Holiday',
      submenu: [
        toggle("Santa's List", 'list', { accelerator: 'CmdOrCtrl+L' }),
        toggle('Snow', 'snow', { enabled: !s.humbug }),
        toggle('String Lights', 'lights', { enabled: !s.humbug }),
        toggle('Jingle on Save', 'jingle', { enabled: !s.humbug }),
        sep,
        cmd('Summon the Sleigh', 'sleigh', undefined, { enabled: !s.humbug }),
        cmd('Unwrap the Gift Again', 'gift'),
        sep,
        toggle('Bah Humbug Mode', 'humbug', { accelerator: 'CmdOrCtrl+Shift+H' }),
      ],
    },
    ...(isMac ? [{ role: 'windowMenu' }] : []),
    {
      role: 'help',
      submenu: [
        {
          label: 'Open Source Credits',
          click: () => shell.openPath(path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, '../../out'), 'THIRD-PARTY-NOTICES.txt')),
        },
      ],
    },
  ]);
}

module.exports = { buildMenu, THEMES };
