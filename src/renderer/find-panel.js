import {
  SearchQuery, setSearchQuery, getSearchQuery, findNext, findPrevious, replaceNext, replaceAll, closeSearchPanel, selectMatches,
} from '@codemirror/search';
import { runScopeHandlers } from '@codemirror/view';

const MAX_COUNT = 1000;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function createFindPanel(view) {
  const search = el('input', { className: 'find-input', placeholder: 'Find', name: 'search', spellcheck: false });
  search.setAttribute('main-field', 'true');
  search.setAttribute('aria-label', 'Find');
  const replace = el('input', { className: 'find-input', placeholder: 'Replace with', name: 'replace', spellcheck: false });
  replace.setAttribute('aria-label', 'Replace with');
  const count = el('span', { className: 'find-count' });
  count.setAttribute('role', 'status');

  const option = (text, title) => {
    const b = el('button', { type: 'button', className: 'find-option', textContent: text, title });
    b.setAttribute('aria-label', title);
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { press(b, b.getAttribute('aria-pressed') !== 'true'); commit(); };
    return b;
  };
  const press = (b, on) => b.setAttribute('aria-pressed', String(on));
  const pressed = (b) => b.getAttribute('aria-pressed') === 'true';
  const action = (text, run) => el('button', { type: 'button', className: 'find-action', textContent: text, onclick: () => run(view) });

  const caseSensitive = option('Aa', 'Match case');
  const wholeWord = option('W', 'Whole word');
  const regexp = option('.*', 'Regular expression');
  const close = el('button', { type: 'button', className: 'find-close', textContent: '×', title: 'Close (Esc)', onclick: () => closeSearchPanel(view) });
  close.setAttribute('aria-label', 'Close find');

  const dom = el(
    'div', { className: 'find-panel' },
    el('div', { className: 'find-row' }, search, caseSensitive, wholeWord, regexp,
      action('Previous', findPrevious), action('Next', findNext), action('Select all', selectMatches), count, close),
    el('div', { className: 'find-row' }, replace, action('Replace', replaceNext), action('Replace all', replaceAll)),
  );

  let query = getSearchQuery(view.state);
  function show(q) {
    query = q;
    search.value = q.search;
    replace.value = q.replace;
    press(caseSensitive, q.caseSensitive);
    press(wholeWord, q.wholeWord);
    press(regexp, q.regexp);
  }

  function commit() {
    const next = new SearchQuery({
      search: search.value,
      replace: replace.value,
      caseSensitive: pressed(caseSensitive),
      wholeWord: pressed(wholeWord),
      regexp: pressed(regexp),
      // Without this, searching for "\n" as plain text would match line breaks.
      literal: !pressed(regexp),
    });
    if (!next.eq(query)) {
      query = next;
      view.dispatch({ effects: setSearchQuery.of(next) });
    }
  }

  let timer = 0;
  function recount() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      count.classList.remove('is-empty');
      if (!query.search) { count.textContent = ''; return; }
      if (!query.valid) { count.textContent = 'Not a valid pattern'; count.classList.add('is-empty'); return; }
      const { from, to } = view.state.selection.main;
      const cursor = query.getCursor(view.state);
      let total = 0;
      let current = 0;
      for (let m = cursor.next(); !m.done && total < MAX_COUNT; m = cursor.next()) {
        total++;
        if (m.value.from === from && m.value.to === to) current = total;
      }
      if (!total) { count.textContent = 'Not on the list'; count.classList.add('is-empty'); return; }
      const all = total >= MAX_COUNT ? `${MAX_COUNT}+` : total;
      count.textContent = current ? `${current} of ${all}` : `${all} found`;
    }, 60);
  }

  search.oninput = commit;
  replace.oninput = commit;
  dom.onkeydown = (e) => {
    if (runScopeHandlers(view, e, 'search-panel')) e.preventDefault();
    else if (e.key === 'Enter' && e.target === search) {
      e.preventDefault();
      (e.shiftKey ? findPrevious : findNext)(view);
    } else if (e.key === 'Enter' && e.target === replace) {
      e.preventDefault();
      replaceNext(view);
    }
  };

  show(query);
  return {
    dom,
    top: true,
    mount() { search.select(); recount(); },
    update(u) {
      for (const tr of u.transactions) {
        for (const e of tr.effects) if (e.is(setSearchQuery) && !e.value.eq(query)) show(e.value);
      }
      if (u.docChanged || u.selectionSet || u.transactions.some((t) => t.effects.some((e) => e.is(setSearchQuery)))) recount();
    },
    destroy() { clearTimeout(timer); },
  };
}
