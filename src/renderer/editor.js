import { basicSetup } from 'codemirror';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { HighlightStyle, LanguageDescription, LanguageSupport, indentUnit, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { gotoLine, search } from '@codemirror/search';
import { languages as allLanguages } from '@codemirror/language-data';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { tags as t } from '@lezer/highlight';
import { createFindPanel } from './find-panel.js';

// Same language list as CodeMirror ships, with Markdown that also colours its code blocks.
export const languages = allLanguages.map((lang) =>
  lang.name === 'Markdown'
    ? LanguageDescription.of({
        name: 'Markdown',
        extensions: ['md', 'markdown', 'mkd'],
        load: async () => markdown({ base: markdownLanguage, codeLanguages: allLanguages }),
      })
    : lang,
);

export const languageFor = (filename) => LanguageDescription.matchFilename(languages, filename);
export const languageNamed = (name) => languages.find((l) => l.name === name) ?? null;

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: 'var(--c-keyword)' },
  { tag: [t.string, t.special(t.string), t.attributeValue], color: 'var(--c-string)' },
  { tag: [t.regexp, t.escape], color: 'var(--c-escape)' },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color], color: 'var(--c-number)' },
  { tag: [t.comment, t.meta, t.processingInstruction], color: 'var(--c-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--c-function)' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.name)], color: 'var(--c-type)' },
  { tag: [t.propertyName, t.attributeName, t.labelName], color: 'var(--c-property)' },
  { tag: [t.tagName, t.angleBracket], color: 'var(--c-tag)' },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket], color: 'var(--c-punctuation)' },
  { tag: t.heading, color: 'var(--c-keyword)', fontWeight: '700' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: [t.link, t.url], color: 'var(--c-type)', textDecoration: 'underline' },
  { tag: t.monospace, color: 'var(--c-string)' },
  { tag: t.quote, color: 'var(--c-comment)' },
  { tag: t.invalid, color: 'var(--c-tag)', textDecoration: 'underline wavy' },
]);

const baseTheme = EditorView.theme({
  '&': { height: '100%', fontSize: 'var(--code-size)', color: 'var(--text)', backgroundColor: 'transparent' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--code-font)', lineHeight: '1.6' },
  '.cm-content': { padding: '10px 0 40vh', caretColor: 'var(--caret)' },
});

export function sniffIndent(text) {
  const counts = { tab: 0, 2: 0, 4: 0, 8: 0 };
  let previous = 0;
  for (const line of text.slice(0, 60_000).split('\n').slice(0, 1000)) {
    if (!line.trim()) continue;
    if (line[0] === '\t') { counts.tab++; continue; }
    const depth = line.length - line.trimStart().length;
    const step = Math.abs(depth - previous);
    if (step in counts) counts[step]++;
    previous = depth;
  }
  const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (!n) return '  ';
  return best === 'tab' ? '\t' : ' '.repeat(+best);
}

export function kindAt(state) {
  const tree = syntaxTree(state);
  return (pos) => {
    for (let node = tree.resolveInner(pos, 1); node; node = node.parent) {
      if (/comment/i.test(node.name)) return 'comment';
      if (/string/i.test(node.name) && !/template/i.test(node.name)) return 'string';
      if (node.name === 'TemplateString' && node.from <= pos && tree.resolveInner(pos, 1).name === 'TemplateString') return 'string';
    }
    return 'code';
  };
}

export function createEditor({ text, wrap, dark, onUpdate, parent }) {
  const slots = { language: new Compartment(), wrap: new Compartment(), dark: new Compartment() };
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      extensions: [
        Prec.high(keymap.of([{ key: 'Ctrl-g', run: gotoLine }])),
        basicSetup,
        keymap.of([indentWithTab]),
        search({ top: true, createPanel: createFindPanel }),
        syntaxHighlighting(highlight),
        indentUnit.of(sniffIndent(text)),
        slots.language.of([]),
        slots.wrap.of(wrap ? EditorView.lineWrapping : []),
        slots.dark.of(EditorView.darkTheme.of(dark)),
        baseTheme,
        EditorView.updateListener.of(onUpdate),
        EditorView.contentAttributes.of({ 'aria-label': 'Editor' }),
      ],
    }),
  });
  return {
    view,
    setWrap: (on) => view.dispatch({ effects: slots.wrap.reconfigure(on ? EditorView.lineWrapping : []) }),
    setDark: (on) => view.dispatch({ effects: slots.dark.reconfigure(EditorView.darkTheme.of(on)) }),
    async setLanguage(description) {
      const support = description ? await description.load() : [];
      const extension = support instanceof LanguageSupport ? support : [];
      view.dispatch({ effects: slots.language.reconfigure(extension) });
    },
  };
}
