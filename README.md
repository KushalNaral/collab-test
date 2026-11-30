## Run

```bash
# Terminal 1: collaboration server (ws://localhost:1234)
cd server && npm run dev

# Terminal 2: client (http://localhost:5173)
npm run dev
```

## Project structure

```
server/server.ts         Hocuspocus server (run with tsx)
src/Editor.tsx           Editor, Yjs provider, presence UI
src/editor/setup.ts      Schema, input rules, keymap
src/editor/Toolbar.tsx   Formatting toolbar
src/editor.css           Editor styles
```
