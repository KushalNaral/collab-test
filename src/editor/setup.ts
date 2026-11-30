import { Schema, type MarkSpec } from "prosemirror-model";
import { schema as basic } from "prosemirror-schema-basic";
import {
  addListNodes,
  splitListItem,
  liftListItem,
  sinkListItem,
} from "prosemirror-schema-list";
import { keymap } from "prosemirror-keymap";
import { toggleMark } from "prosemirror-commands";
import {
  inputRules,
  wrappingInputRule,
  textblockTypeInputRule,
  undoInputRule,
} from "prosemirror-inputrules";
import type { Command } from "prosemirror-state";

const underline: MarkSpec = {
  parseDOM: [{ tag: "u" }, { style: "text-decoration=underline" }],
  toDOM() {
    return ["u", 0];
  },
};

const strikethrough: MarkSpec = {
  parseDOM: [
    { tag: "s" },
    { tag: "del" },
    { style: "text-decoration=line-through" },
  ],
  toDOM() {
    return ["s", 0];
  },
};

export const schema = new Schema({
  nodes: addListNodes(basic.spec.nodes, "paragraph block*", "block"),
  marks: basic.spec.marks
    .addToEnd("underline", underline)
    .addToEnd("strikethrough", strikethrough),
});

// Markdown-style shortcuts: "# ", "> ", "- ", "1. ", "```"
export function buildInputRules() {
  const { blockquote, ordered_list, bullet_list, code_block, heading } =
    schema.nodes;

  return inputRules({
    rules: [
      wrappingInputRule(/^\s*>\s$/, blockquote),
      wrappingInputRule(
        /^(\d+)\.\s$/,
        ordered_list,
        (m) => ({ order: +m[1] }),
        (m, node) => node.childCount + node.attrs.order === +m[1]
      ),
      wrappingInputRule(/^\s*([-+*])\s$/, bullet_list),
      textblockTypeInputRule(/^```$/, code_block),
      textblockTypeInputRule(/^(#{1,3})\s$/, heading, (m) => ({
        level: m[1].length,
      })),
    ],
  });
}

const hardBreak: Command = (state, dispatch) => {
  dispatch?.(
    state.tr.replaceSelectionWith(schema.nodes.hard_break.create()).scrollIntoView()
  );
  return true;
};

export function buildKeymap() {
  const { strong, em, underline, code } = schema.marks;
  const { list_item } = schema.nodes;

  return keymap({
    "Mod-b": toggleMark(strong),
    "Mod-i": toggleMark(em),
    "Mod-u": toggleMark(underline),
    "Mod-`": toggleMark(code),
    "Shift-Enter": hardBreak,
    Enter: splitListItem(list_item),
    Tab: sinkListItem(list_item),
    "Shift-Tab": liftListItem(list_item),
    Backspace: undoInputRule,
  });
}
