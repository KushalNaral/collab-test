import type { ReactNode, RefObject } from "react";
import type { Command, EditorState } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import type { MarkType, NodeType } from "prosemirror-model";
import { lift, setBlockType, toggleMark, wrapIn } from "prosemirror-commands";
import { liftListItem, wrapInList } from "prosemirror-schema-list";
import { undo, redo } from "y-prosemirror";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Minus,
  Undo2,
  Redo2,
} from "lucide-react";
import { schema } from "./setup";

const markActive = (state: EditorState, type: MarkType) => {
  const { from, $from, to, empty } = state.selection;
  return empty
    ? !!type.isInSet(state.storedMarks || $from.marks())
    : state.doc.rangeHasMark(from, to, type);
};

const inside = (state: EditorState, type: NodeType) => {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type === type) return true;
  }
  return false;
};

const insertRule: Command = (state, dispatch) => {
  dispatch?.(
    state.tr
      .replaceSelectionWith(schema.nodes.horizontal_rule.create())
      .scrollIntoView()
  );
  return true;
};

function Btn(props: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tb-btn${props.active ? " is-active" : ""}`}
      title={props.title}
      aria-label={props.title}
      aria-pressed={props.active}
      disabled={props.disabled}
      // keep focus/selection in the editor
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

type Props = {
  viewRef: RefObject<EditorView | null>;
  state: EditorState | null;
};

export default function Toolbar({ viewRef, state }: Props) {
  const { paragraph, heading, code_block, blockquote, bullet_list, ordered_list, list_item } =
    schema.nodes;
  const { strong, em, underline, strikethrough, code, link } = schema.marks;
  const disabled = !state;

  const run = (cmd: Command) => {
    const view = viewRef.current;
    if (!view) return;
    cmd(view.state, view.dispatch, view);
    view.focus();
  };

  const markBtn = (type: MarkType, title: string, icon: ReactNode) => (
    <Btn
      title={title}
      disabled={disabled}
      active={!!state && markActive(state, type)}
      onClick={() => run(toggleMark(type))}
    >
      {icon}
    </Btn>
  );

  const toggleList =
    (type: NodeType): Command =>
    (s, dispatch) =>
      inside(s, type)
        ? liftListItem(list_item)(s, dispatch)
        : wrapInList(type)(s, dispatch);

  const toggleQuote: Command = (s, dispatch) =>
    inside(s, blockquote) ? lift(s, dispatch) : wrapIn(blockquote)(s, dispatch);

  const toggleLink = () => {
    const view = viewRef.current;
    if (!view) return;
    if (markActive(view.state, link)) {
      toggleMark(link)(view.state, view.dispatch);
    } else {
      let href = window.prompt("Link URL")?.trim();
      if (!href) return;
      if (!/^(https?:|mailto:)/i.test(href)) href = `https://${href}`;
      toggleMark(link, { href })(view.state, view.dispatch);
    }
    view.focus();
  };

  const blockValue = (() => {
    if (!state) return "p";
    const parent = state.selection.$from.parent;
    if (parent.type === heading) return `h${parent.attrs.level}`;
    if (parent.type === code_block) return "code";
    return "p";
  })();

  const onBlockChange = (value: string) => {
    if (value === "p") run(setBlockType(paragraph));
    else if (value === "code") run(setBlockType(code_block));
    else run(setBlockType(heading, { level: Number(value.slice(1)) }));
  };

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <div className="tb-group">
        <Btn
          title="Undo (Ctrl/Cmd+Z)"
          disabled={disabled}
          onClick={() => {
            const v = viewRef.current;
            if (v) {
              undo(v.state);
              v.focus();
            }
          }}
        >
          <Undo2 size={16} />
        </Btn>
        <Btn
          title="Redo (Ctrl/Cmd+Y)"
          disabled={disabled}
          onClick={() => {
            const v = viewRef.current;
            if (v) {
              redo(v.state);
              v.focus();
            }
          }}
        >
          <Redo2 size={16} />
        </Btn>
      </div>

      <div className="tb-group">
        <select
          className="tb-select"
          value={blockValue}
          disabled={disabled}
          onChange={(e) => onBlockChange(e.target.value)}
          aria-label="Text style"
        >
          <option value="p">Paragraph</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="code">Code block</option>
        </select>
      </div>

      <div className="tb-group">
        {markBtn(strong, "Bold (Ctrl/Cmd+B)", <Bold size={16} />)}
        {markBtn(em, "Italic (Ctrl/Cmd+I)", <Italic size={16} />)}
        {markBtn(underline, "Underline (Ctrl/Cmd+U)", <Underline size={16} />)}
        {markBtn(strikethrough, "Strikethrough", <Strikethrough size={16} />)}
        {markBtn(code, "Inline code (Ctrl/Cmd+`)", <Code size={16} />)}
        <Btn
          title="Link"
          disabled={disabled}
          active={!!state && markActive(state, link)}
          onClick={toggleLink}
        >
          <LinkIcon size={16} />
        </Btn>
      </div>

      <div className="tb-group">
        <Btn
          title="Bulleted list"
          disabled={disabled}
          active={!!state && inside(state, bullet_list)}
          onClick={() => run(toggleList(bullet_list))}
        >
          <List size={16} />
        </Btn>
        <Btn
          title="Numbered list"
          disabled={disabled}
          active={!!state && inside(state, ordered_list)}
          onClick={() => run(toggleList(ordered_list))}
        >
          <ListOrdered size={16} />
        </Btn>
        <Btn
          title="Quote"
          disabled={disabled}
          active={!!state && inside(state, blockquote)}
          onClick={() => run(toggleQuote)}
        >
          <Quote size={16} />
        </Btn>
        <Btn title="Divider" disabled={disabled} onClick={() => run(insertRule)}>
          <Minus size={16} />
        </Btn>
      </div>
    </div>
  );
}
