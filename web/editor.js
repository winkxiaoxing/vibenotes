import "./study-tuner.js";
import * as logDates from "./log-dates.js";
import { EditorState, Compartment } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  drawSelection,
  dropCursor,
  rectangularSelection,
  highlightActiveLine,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  searchKeymap,
  highlightSelectionMatches,
  search,
} from "@codemirror/search";
import {
  syntaxHighlighting,
  HighlightStyle,
  bracketMatching,
  indentOnInput,
} from "@codemirror/language";
import { markdown } from "@codemirror/lang-markdown";
import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { tags } from "@lezer/highlight";
const theme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "13px",
    backgroundColor: "var(--bg)",
    color: "var(--ink)",
  },
  ".cm-scroller": {
    fontFamily: "var(--mono)",
    lineHeight: "25px",
    overflow: "auto",
  },
  ".cm-content": { padding: "0 18px 30px 0", caretColor: "var(--accent)" },
  ".cm-line": { padding: "0" },
  ".cm-gutters": {
    backgroundColor: "var(--bg)",
    color: "#a3acb9",
    border: "none",
    minWidth: "42px",
    fontSize: "12px",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 11px 0 4px" },
  ".cm-activeLine,.cm-activeLineGutter": { backgroundColor: "transparent" },
  ".cm-selectionBackground,.cm-content ::selection": {
    backgroundColor: "var(--accentbg)!important",
  },
  ".cm-panels": {
    background: "var(--side)",
    color: "var(--ink)",
    border: "1px solid var(--line)",
  },
  ".cm-search input,.cm-search button": {
    background: "var(--bg)",
    color: "var(--ink)",
    border: "1px solid var(--line)",
    borderRadius: "4px",
  },
  "&.cm-focused": { outline: "none" },
});
const highlight = HighlightStyle.define([
  { tag: tags.heading, color: "#8265ad", fontWeight: "600" },
  { tag: tags.strong, color: "#886b38", fontWeight: "600" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.link, color: "#3c70a8" },
  { tag: [tags.string, tags.attributeValue], color: "#3f8266" },
  { tag: tags.keyword, color: "#8c63a9" },
  { tag: tags.comment, color: "#8a94a1" },
  { tag: tags.number, color: "#ba7647" },
  { tag: tags.tagName, color: "#3d6f9e" },
]);
window.VNLogDates = logDates;
window.VNEditor = {
  create(parent, source, language, onChange, saved, onSelection) {
    const state =
      saved ||
      EditorState.create({
        doc: source,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          dropCursor(),
          rectangularSelection(),
          highlightActiveLine(),
          bracketMatching(),
          indentOnInput(),
          highlightSelectionMatches(),
          search({ top: true }),
          keymap.of([
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            indentWithTab,
          ]),
          language === "html"
            ? html()
            : language === "json"
              ? json()
              : markdown(),
          syntaxHighlighting(highlight),
          theme,
        ],
      });
    const view = new EditorView({
      state,
      parent,
      dispatchTransactions(transactions, view) {
        view.update(transactions);
        if (transactions.some((tr) => tr.docChanged)) onChange(view.state.doc.toString());
        if (transactions.some((tr) => tr.selection || tr.docChanged))
          onSelection?.(view.state.selection.main);
      },
    });
    return view;
  },
  replace(view, source) {
    const previous = view.state.doc.toString();
    if (previous === source) return;
    let from = 0, oldEnd = previous.length, end = source.length;
    while (from < Math.min(oldEnd, end) && previous[from] === source[from]) from++;
    while (oldEnd > from && end > from && previous[oldEnd - 1] === source[end - 1]) {
      oldEnd--;
      end--;
    }
    view.dispatch({ changes: { from, to: oldEnd, insert: source.slice(from, end) } });
  },
  reveal(view, {from, to}) {
    view.dispatch({ selection: {anchor: from, head: to}, effects: EditorView.scrollIntoView(from, {y: "center", x: "nearest"}) });
  },
};
