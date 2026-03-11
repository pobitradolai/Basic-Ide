import { useState } from 'react';
import Editor from '@monaco-editor/react';
import { FileCode } from 'lucide-react';

import { useEditorStore } from '../hooks/useEditorStore';
import { Sidebar } from '../components/Sidebar';
import { EditorTabBar } from '../components/TabBar';
import { TitleBar } from '../components/TitleBar';
import { OutputPanel } from '../components/OutputPanel';
import { StatusBar } from '../components/StatusBar';

export default function CodeEditor() {
  const store = useEditorStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });

  const handleEditorMount = (editor: any) => {
    editor.onDidChangeCursorPosition((e: any) => {
      setCursorPos({ line: e.position.lineNumber, col: e.position.column });
    });
  };

  return (
    <div
      className="flex flex-col h-screen w-full overflow-hidden"
      style={{ background: '#1e1e1e', color: '#cccccc' }}
      onKeyDown={e => {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') {
          e.preventDefault();
          store.saveFile();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') {
          e.preventDefault();
          store.saveFileAs();
        }
      }}
      tabIndex={-1}
    >
      {/* ── Title Bar ── */}
      <TitleBar
        activeLanguage={store.activeTab?.language ?? 'plaintext'}
        hasActiveTab={!!store.activeTab}
        sidebarOpen={sidebarOpen}
        consoleOpen={consoleOpen}
        onOpenFolder={store.openFolder}
        onOpenFile={store.openFileDialog}
        onSave={store.saveFile}
        onRun={() => { store.runCode(); setConsoleOpen(true); }}
        onToggleSidebar={() => setSidebarOpen(v => !v)}
        onToggleConsole={() => setConsoleOpen(v => !v)}
        onLanguageChange={() => {/* handled via select in TitleBar */}}
      />

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Sidebar ── */}
        {sidebarOpen && (
          <Sidebar
            tree={store.tree}
            rootPath={store.rootPath}
            activeFilePath={store.activeTab?.path ?? null}
            isLoading={store.isLoading}
            onFileClick={store.openFileNode}
            onFolderToggle={store.toggleFolder}
            onOpenFolder={store.openFolder}
            onNewFile={store.newFile}
            onNewFolder={store.newFolder}
            onDelete={store.deleteFile}
            onRefresh={store.openFolder}
          />
        )}

        {/* ── Editor Column ── */}
        <div className="flex flex-col flex-1 overflow-hidden">

          {/* ── Tab Bar ── */}
          <EditorTabBar
            tabs={store.tabs}
            activeTabId={store.activeTabId}
            onTabClick={store.setActiveTabId}
            onTabClose={store.closeTab}
            onNewTab={() => {}}
          />

          {/* ── Monaco Editor ── */}
          <div className="flex-1 overflow-hidden">
            {store.activeTab ? (
              <Editor
                height="100%"
                language={store.activeTab.language}
                value={store.activeTab.content}
                theme="vs-dark"
                onChange={store.handleEditorChange}
                onMount={handleEditorMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  automaticLayout: true,
                  tabSize: 2,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  smoothScrolling: true,
                  cursorBlinking: 'smooth',
                  fontLigatures: true,
                  fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace",
                  renderLineHighlight: 'line',
                  bracketPairColorization: { enabled: true },
                  formatOnPaste: true,
                  suggestOnTriggerCharacters: true,
                }}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-600 gap-3">
                <FileCode className="h-14 w-14 opacity-20" />
                <p className="text-[13px]">Open a folder or file to get started</p>
                <div className="flex gap-3 mt-1">
                  <button
                    onClick={store.openFolder}
                    className="text-[12px] text-blue-400 hover:text-blue-300 border border-blue-400/30 hover:border-blue-400/60 px-3 py-1.5 rounded"
                  >
                    Open Folder
                  </button>
                  <button
                    onClick={store.openFileDialog}
                    className="text-[12px] text-gray-400 hover:text-gray-300 border border-gray-600 hover:border-gray-400 px-3 py-1.5 rounded"
                  >
                    Open File
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── Output Panel ── */}
          {consoleOpen && (
            <OutputPanel
              lines={store.output}
              onClear={store.clearOutput}
              onClose={() => setConsoleOpen(false)}
            />
          )}
        </div>
      </div>

      {/* ── Status Bar ── */}
      <StatusBar
        language={store.activeTab?.language ?? 'plaintext'}
        isDirty={store.activeTab?.isDirty ?? false}
        filePath={store.activeTab?.path ?? null}
        line={cursorPos.line}
        col={cursorPos.col}
      />
    </div>
  );
}