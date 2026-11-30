import { useEffect, useRef, useState } from "react";
import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { keymap } from "prosemirror-keymap";
import { baseKeymap } from "prosemirror-commands";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";
import {
    ySyncPlugin,
    yCursorPlugin,
    yUndoPlugin,
    undo,
    redo,
} from "y-prosemirror";
import { schema, buildInputRules, buildKeymap } from "./editor/setup";
import Toolbar from "./editor/Toolbar";
import "prosemirror-view/style/prosemirror.css";
import "./editor.css";

const COLORS = ["#e11d48", "#2563eb", "#16a34a", "#d97706", "#7c3aed"];
const DOC_NAME = "example-document";

// Generated once per browser tab
const me = {
    name: `User ${Math.floor(Math.random() * 100)}`,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
};

type Peer = { id: number; name: string; color: string };

const initials = (name: string) =>
name
.split(" ")
.map((p) => p[0])
.join("")
.slice(0, 2)
.toUpperCase();

export default function Editor() {
    const containerRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const [editorState, setEditorState] = useState<EditorState | null>(null);
    const [status, setStatus] = useState("connecting");
    const [peers, setPeers] = useState<Peer[]>([]);

    useEffect(() => {
        if (!containerRef.current) return;

        const ydoc = new Y.Doc();
        const WS_URL =
            import.meta.env.VITE_WS_URL ??
            `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:1234`;

            const provider = new HocuspocusProvider({
            url: WS_URL,
            name: DOC_NAME,
            document: ydoc,
        });

        provider.setAwarenessField("user", me);
        provider.on("status", ({ status }: { status: string }) => setStatus(status));

        const awareness = provider.awareness!;
        const updatePeers = () => {
            const list: Peer[] = [];
            awareness.getStates().forEach((s, id) => {
                if (s.user) list.push({ id, name: s.user.name, color: s.user.color });
            });
            setPeers(list);
        };
        awareness.on("change", updatePeers);
        updatePeers();

        const yXmlFragment = ydoc.getXmlFragment("prosemirror");

        const view = new EditorView(containerRef.current, {
            state: EditorState.create({
                schema,
                plugins: [
                    ySyncPlugin(yXmlFragment),
                    yCursorPlugin(awareness),
                    yUndoPlugin(),
                    buildInputRules(),
                    keymap({
                        "Mod-z": undo,
                        "Mod-y": redo,
                        "Mod-Shift-z": redo,
                    }),
                    buildKeymap(),
                    keymap(baseKeymap),
                ],
            }),
            // Mirror every transaction into React state so the toolbar stays in sync
            dispatchTransaction(this: EditorView, tr) {
                const next = this.state.apply(tr);
                this.updateState(next);
                setEditorState(next);
            },
        });

        viewRef.current = view;
        setEditorState(view.state);

        return () => {
            awareness.off("change", updatePeers);
            view.destroy();
            viewRef.current = null;
            provider.destroy();
            ydoc.destroy();
        };
    }, []);

    const text = editorState
        ? editorState.doc.textBetween(0, editorState.doc.content.size, " ")
        : "";
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;

        return (
            <div className="editor-shell">
            <header className="editor-topbar">
            <div className="doc-title">{DOC_NAME}</div>
            <div className="presence">
            <span className={`status status-${status}`}>{status}</span>
            <div className="avatars">
            {peers.map((p) => (
                <span
                key={p.id}
                className="avatar"
                style={{ background: p.color }}
                title={p.name}
                >
                {initials(p.name)}
                </span>
            ))}
            </div>
            </div>
            </header>

            <Toolbar viewRef={viewRef} state={editorState} />

            <main className="editor-scroll">
            <div className="editor-paper">
            <div ref={containerRef} className="editor" />
            </div>
            </main>

            <footer className="editor-footer">
            {words} words · {text.length} characters
            </footer>
            </div>
        );
}
