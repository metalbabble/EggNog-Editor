// Santa's code review. Pure functions: text in, naughty/nice list out.
// `kindAt(pos)` says whether a position sits in a 'comment', a 'string' or 'code'.

const JS = ['JavaScript', 'TypeScript', 'JSX', 'TSX'];
const SQL = ['SQL', 'MySQL', 'PostgreSQL', 'SQLite', 'MariaDB SQL', 'MS SQL', 'PLSQL'];
const CSS = ['CSS', 'SCSS', 'LESS', 'Sass'];
const MARKUP = ['HTML', 'Vue', 'Angular Template'];

// where: which kinds of text the pattern counts in.
const NAUGHTY = [
  { id: 'conflict', re: /^(<{7}|>{7}) .*$/gm, say: 'Merge conflict left under the tree', weight: 5 },
  { id: 'todo', re: /\b(TODO|FIXME|HACK|XXX)\b/g, where: ['comment'], say: (m) => `${m[1]}: a promise not yet kept` },
  { id: 'todo-md', langs: ['Markdown', null], re: /\b(TODO|FIXME)\b/g, say: (m) => `${m[1]}: a promise not yet kept` },
  {
    id: 'secret',
    re: /\b(password|passwd|secret|api_?key|token)\b["']?\s*[:=]\s*["'][^"'\s]{6,}["']/gi,
    where: ['code', 'string'],
    say: (m) => `Hard-coded ${m[1].toLowerCase()}: Santa can see it, so can everyone`,
    weight: 4,
  },
  { id: 'console', langs: JS, re: /\bconsole\.(log|debug)\b/g, where: ['code'], say: (m) => `${m[0]} left out with the cookies` },
  { id: 'debugger', langs: JS, re: /\bdebugger\b/g, where: ['code'], say: 'debugger is still in the stocking', weight: 3 },
  { id: 'var', langs: JS, re: /\bvar\s+[\w$[{]/g, where: ['code'], say: 'var? The elves use let and const' },
  { id: 'eqeq', langs: JS, re: /(?<![=!<>])(==|!=)(?!=)/g, where: ['code'], say: (m) => `${m[1]} is a loose ribbon, tie it with ${m[1]}=` },
  { id: 'eval', langs: JS, re: /\beval\s*\(/g, where: ['code'], say: 'eval() is a gift from a stranger', weight: 3 },
  { id: 'empty-catch', langs: JS, re: /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/g, where: ['code'], say: 'An empty catch hides the broken toys', weight: 2 },
  { id: 'select-star', langs: SQL, re: /\bselect\s+\*/gi, where: ['code'], say: 'SELECT * asks for every toy in the shop' },
  { id: 'img-alt', langs: MARKUP, re: /<img\b(?![^>]*\balt\s*=)[^>]*>/gi, say: 'An image with no alt text' },
  { id: 'old-tags', langs: MARKUP, re: /<(marquee|blink|font|center)\b/gi, say: (m) => `<${m[1].toLowerCase()}> is a ghost of Christmas past` },
  { id: 'important', langs: CSS, re: /!important\b/g, where: ['code'], say: '!important is shouting at the carolers' },
];

export const MAX_REVIEW_CHARS = 1_000_000;
const MAX_PER_RULE = 25;

export function review(text, lang, kindAt = () => 'code') {
  const naughty = [];
  const nice = [];
  if (!text.trim()) return { naughty, nice, verdict: null };
  if (text.length > MAX_REVIEW_CHARS) return { naughty, nice, verdict: null, tooBig: true };

  const add = (pos, say, weight = 1, id = '') => naughty.push({ pos, say, weight, id });
  const has = (id) => naughty.some((n) => n.id === id);

  for (const rule of NAUGHTY) {
    if (rule.langs && !rule.langs.includes(lang)) continue;
    let count = 0;
    for (const m of text.matchAll(rule.re)) {
      if (rule.where && !rule.where.includes(kindAt(m.index))) continue;
      add(m.index, typeof rule.say === 'function' ? rule.say(m) : rule.say, rule.weight, rule.id);
      if (++count >= MAX_PER_RULE) break;
    }
  }

  // Whole-file habits get one line each, however often they happen.
  // (Two trailing spaces are a line break in Markdown, so it is excused.)
  if (lang !== 'Markdown') {
    const trailing = [...text.matchAll(/[ \t]+$/gm)];
    if (trailing.length) add(trailing[0].index, `Trailing whitespace on ${trailing.length} line${trailing.length > 1 ? 's' : ''}`, 1, 'trailing');
    else nice.push('No trailing whitespace');
  }
  const tab = text.search(/^\t+\S/m);
  const spaces = text.search(/^ {2,}[^\s*]/m);
  if (tab >= 0 && spaces >= 0) add(Math.max(tab, spaces), 'Tabs and spaces are fighting over the indentation', 1, 'indent');
  else if (tab >= 0 || spaces >= 0) nice.push('Consistent indentation');

  if (text.endsWith('\n')) nice.push('Ends with a newline');
  else add(text.length, 'No newline at the end of the file', 0.5, 'newline');

  if (lang === 'JSON') {
    try {
      JSON.parse(text);
      nice.push('Valid JSON, wrapped perfectly');
    } catch (err) {
      add(jsonErrorPosition(text), `Broken JSON: ${err.message.replace(/, (\.\.\.)?".*$| in JSON at position.*$| \(line.*$/s, '').slice(0, 90)}`, 5, 'json');
    }
  }
  if (lang === 'XML' && typeof DOMParser !== 'undefined') {
    const problem = new DOMParser().parseFromString(text, 'application/xml').querySelector('parsererror');
    if (!problem) nice.push('Well-formed XML');
    else {
      const at = /line (\d+) at column (\d+): ([^\n]*)/.exec(problem.textContent);
      add(at ? offsetOf(text, +at[1], +at[2]) : 0, `Broken XML: ${at ? at[3].trim() : 'it does not parse'}`, 5, 'xml');
    }
  }
  if (SQL.includes(lang)) {
    let writes = 0;
    let unsafe = 0;
    // Blank out comments and strings (same length) so statements split cleanly.
    const code = text.replace(/--.*$|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/gm, (s) => s.replace(/[^\n]/g, ' '));
    for (const m of code.matchAll(/[^;]+/g)) {
      const verb = /^\s*(delete\s+from|update)\b/i.exec(m[0]);
      if (!verb) continue;
      writes++;
      if (/\bwhere\b/i.test(m[0])) continue;
      unsafe++;
      add(m.index + verb[0].search(/\S/), `${verb[1].split(/\s/)[0].toUpperCase()} with no WHERE: nobody gets presents`, 5, 'no-where');
    }
    if (writes && !unsafe) nice.push('Every write has a WHERE');
  }
  if (JS.includes(lang)) {
    if (/\b(const|let)\s/.test(text) && !has('var')) nice.push('Uses const and let');
    if (/\bawait\b/.test(text)) nice.push('Waits patiently (await)');
    if (/\b(describe|test|it)\s*\(\s*['"`]/.test(text)) nice.push('Wrote tests. Extra cookies!');
  }
  if (MARKUP.includes(lang) && /<img\b/i.test(text) && !has('img-alt')) nice.push('Alt text on every image');
  if (lang === 'Markdown' && /^#\s/m.test(text)) nice.push('Has a proper title');

  naughty.sort((a, b) => a.pos - b.pos);
  return { naughty, nice, verdict: verdictFor(naughty) };
}

function verdictFor(naughty) {
  const score = naughty.reduce((sum, n) => sum + n.weight, 0);
  if (score === 0) return { level: 'nice', label: 'Nice' };
  if (score < 3) return { level: 'mostly', label: 'Mostly nice' };
  if (score < 8) return { level: 'naughty', label: 'A bit naughty' };
  return { level: 'coal', label: 'Lump of coal' };
}

function offsetOf(text, line, column) {
  let pos = 0;
  for (let i = 1; i < line; i++) {
    const next = text.indexOf('\n', pos);
    if (next < 0) break;
    pos = next + 1;
  }
  return Math.min(text.length, pos + Math.max(0, column - 1));
}

const JSON_TOKEN =
  /[ \t\r\n]*(?:([{}[\],:])|("(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*")|(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)(?![\w.]))/y;

/** Finds where JSON goes wrong. (JSON.parse knows, but its message often leaves the position out.) */
export function jsonErrorPosition(text) {
  const token = new RegExp(JSON_TOKEN);
  const nesting = [];
  let expect = 'value';
  let end = 0;
  const afterValue = () => (nesting.length ? 'comma' : 'nothing');
  for (;;) {
    let start = end;
    while (' \t\r\n'.includes(text[start] ?? 'x')) start++;
    token.lastIndex = end;
    const m = token.exec(text);
    if (!m) return start;
    const [, mark, string] = m;
    const wantsValue = expect === 'value' || expect === 'value or ]';
    if (wantsValue && (mark === '{' || mark === '[')) {
      nesting.push(mark);
      expect = mark === '{' ? 'key or }' : 'value or ]';
    } else if (wantsValue && !mark) expect = afterValue();
    else if ((expect === 'key' || expect === 'key or }') && string) expect = 'colon';
    else if (expect === 'colon' && mark === ':') expect = 'value';
    else if (expect === 'comma' && mark === ',') expect = nesting.at(-1) === '{' ? 'key' : 'value';
    else if (
      (mark === '}' && nesting.at(-1) === '{' && (expect === 'comma' || expect === 'key or }')) ||
      (mark === ']' && nesting.at(-1) === '[' && (expect === 'comma' || expect === 'value or ]'))
    ) {
      nesting.pop();
      expect = afterValue();
    } else return start;
    end = token.lastIndex;
  }
}

// ---------- calendar ----------

export function sleepsUntilChristmas(now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let christmas = Date.UTC(now.getFullYear(), 11, 25);
  if (today > christmas) christmas = Date.UTC(now.getFullYear() + 1, 11, 25);
  return Math.round((christmas - today) / 86_400_000);
}

export function countdownLabel(now = new Date()) {
  const sleeps = sleepsUntilChristmas(now);
  if (sleeps === 0) return 'Merry Christmas!';
  return `${sleeps} sleep${sleeps === 1 ? '' : 's'} until Christmas`;
}
