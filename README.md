# Code Editor — Tauri + React + TypeScript

A VS Code-style desktop code editor split into clean, separate files.

## File Structure

```
src/
├── types/
│   └── editor.ts           ← Shared TypeScript types (FileNode, Tab)
├── utils/
│   ├── editorUtils.ts      ← Language detection, file icons, helpers
│   └── tauriApi.ts         ← All Tauri invoke() wrappers + dialog helpers
├── hooks/
│   └── useEditorStore.ts   ← Central state: open/save/create/delete logic
├── components/
│   ├── TitleBar.tsx        ← Top toolbar (Open, Save, Run, language select)
│   ├── Sidebar.tsx         ← File explorer tree + context menu + inline rename
│   ├── TabBar.tsx          ← Multi-file tabs with dirty indicator
│   ├── OutputPanel.tsx     ← Collapsible console output panel
│   └── StatusBar.tsx       ← Bottom status bar (lang, line/col, git branch)
└── pages/
    └── CodeEditor.tsx      ← Main page — thin orchestrator, wires everything

src-tauri/src/
└── main.rs                 ← Rust: read/write/create/delete/rename file commands
```

## Features
- 📂 **Open Folder** — native OS folder picker, lazy-loads subfolders on expand
- 📄 **Open File** — native OS file picker, opens in a new tab
- 🗂️ **Multi-tab** — open many files, dirty indicator (●) per tab
- 💾 **Save** `Ctrl+S` — writes to disk via Tauri
- 💾 **Save As** `Ctrl+Shift+S` — pick a new path
- ✏️ **New File / Folder** — inline name input in sidebar or via context menu
- 🗑️ **Delete** — right-click context menu in sidebar
- ▶️ **Run** — executes JavaScript in sandboxed output panel
- 🔵 **Status bar** — line/col, language, unsaved indicator

## Setup

```bash
# Install dependencies
npm install

# Add Tauri dialog plugin
npm run tauri add dialog

# Add to Cargo.toml dependencies:
# tauri-plugin-dialog = "2"
# serde = { version = "1", features = ["derive"] }

# Run in dev mode
npm run tauri dev

# Build for production
npm run tauri build
```