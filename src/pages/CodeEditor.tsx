import { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { FileCode } from 'lucide-react';

import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@/components/ui/resizable';

import { useAppDispatch, useAppSelector } from '../hooks/reduxHooks';
import { FileNode } from '../types/editor';
import {
  selectTree,
  selectRootPath,
  selectTabs,
  selectActiveTabId,
  selectActiveTab,
  selectOutput,
  selectIsLoading,
  openFolder,
  openFileDialog,
  openFilePath,
  toggleFolder,
  saveFile,
  saveFileAs,
  newFile,
  newFolder,
  deleteEntry_,
  handleEditorChange,
  closeTab,
  setActiveTabId,
  runCode,
  clearOutput,
  refreshFolder,
} from '../store/editorSlice';
import { Sidebar } from '../components/Sidebar';
import { EditorTabBar } from '../components/TabBar';
import { TitleBar } from '../components/TitleBar';
import { OutputPanel } from '../components/OutputPanel';
import { StatusBar } from '../components/StatusBar';

export default function CodeEditor() {
  const dispatch = useAppDispatch();

  // Selectors
  const tree = useAppSelector(selectTree);
  const rootPath = useAppSelector(selectRootPath);
  const tabs = useAppSelector(selectTabs);
  const activeTabId = useAppSelector(selectActiveTabId);
  const activeTab = useAppSelector(selectActiveTab);
  const output = useAppSelector(selectOutput);
  const isLoading = useAppSelector(selectIsLoading);

  // Local state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') {
        e.preventDefault();
        dispatch(saveFile());
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') {
        e.preventDefault();
        dispatch(saveFileAs());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch]);

  const handleEditorMount = (editor: any) => {
    editor.onDidChangeCursorPosition((e: any) => {
      setCursorPos({ line: e.position.lineNumber, col: e.position.column });
    });
  };

  const handleRunCode = () => {
    dispatch(runCode());
    setConsoleOpen(true);
  };

  const handleOpenFileNode = async (node: FileNode) => {
    if (node.type === 'file') {
      dispatch(openFilePath(node.path));
    }
  };

  const handleToggleFolder = (node: FileNode) => {
    dispatch(toggleFolder(node));
  };

  const handleRefresh = () => {
    if (rootPath) {
      dispatch(refreshFolder(rootPath));
    } else {
      dispatch(openFolder());
    }
  };

  return (
    <div
      className="flex flex-col h-screen w-full overflow-hidden"
      style={{ background: '#1e1e1e', color: '#cccccc' }}
      tabIndex={-1}
    >
      {/* ── Title Bar ── */}
      <TitleBar
        activeLanguage={activeTab?.language ?? 'plaintext'}
        hasActiveTab={!!activeTab}
        sidebarOpen={sidebarOpen}
        consoleOpen={consoleOpen}
        onOpenFolder={() => dispatch(openFolder())}
        onOpenFile={() => dispatch(openFileDialog())}
        onSave={() => dispatch(saveFile())}
        onRun={handleRunCode}
        onToggleSidebar={() => setSidebarOpen(v => !v)}
        onToggleConsole={() => setConsoleOpen(v => !v)}
        onLanguageChange={() => {}}
      />

      {/* ── Body: Horizontal split (Sidebar | Editor+Terminal) ── */}
      <div className="flex flex-1 overflow-hidden">
        <ResizablePanelGroup orientation="horizontal" className="flex-1">

          {/* ── Sidebar Panel ── */}
          {sidebarOpen && (
            <>
              <ResizablePanel
                defaultSize={18}
                minSize={12}
                maxSize={35}
                className="overflow-hidden"
              >
                <Sidebar
                  tree={tree}
                  rootPath={rootPath}
                  activeFilePath={activeTab?.path ?? null}
                  isLoading={isLoading}
                  onFileClick={handleOpenFileNode}
                  onFolderToggle={handleToggleFolder}
                  onOpenFolder={() => dispatch(openFolder())}
                  onNewFile={(path, name) =>
                    dispatch(newFile({ parentPath: path, fileName: name }))
                  }
                  onNewFolder={(path, name) =>
                    dispatch(newFolder({ parentPath: path, folderName: name }))
                  }
                  onDelete={(node) => dispatch(deleteEntry_(node))}
                  onRefresh={handleRefresh}
                />
              </ResizablePanel>

              {/* Drag handle between sidebar and editor */}
              <ResizableHandle withHandle className="bg-[#2d2d2d] hover:bg-[#3e3e3e]" />
            </>
          )}

          {/* ── Editor + Terminal Column ── */}
          <ResizablePanel defaultSize={sidebarOpen ? 82 : 100} minSize={40}>
            <ResizablePanelGroup orientation="vertical" className="h-full">

              {/* ── Editor Panel ── */}
              <ResizablePanel
                defaultSize={consoleOpen ? 70 : 100}
                minSize={30}
                className="flex flex-col overflow-hidden"
              >
                {/* Tab Bar */}
                <EditorTabBar
                  tabs={tabs}
                  activeTabId={activeTabId}
                  onTabClick={(id) => dispatch(setActiveTabId(id))}
                  onTabClose={(id) => dispatch(closeTab(id))}
                  onNewTab={() => {}}
                />

                {/* Monaco Editor */}
                <div className="flex-1 overflow-hidden">
                  {activeTab ? (
                    <Editor
                      height="100%"
                      language={activeTab.language}
                      value={activeTab.content}
                      theme="vs-dark"
                      onChange={(value) => dispatch(handleEditorChange(value))}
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
                        fontFamily:
                          "'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace",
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
                          onClick={() => dispatch(openFolder())}
                          className="text-[12px] text-blue-400 hover:text-blue-300 border border-blue-400/30 hover:border-blue-400/60 px-3 py-1.5 rounded"
                        >
                          Open Folder
                        </button>
                        <button
                          onClick={() => dispatch(openFileDialog())}
                          className="text-[12px] text-gray-400 hover:text-gray-300 border border-gray-600 hover:border-gray-400 px-3 py-1.5 rounded"
                        >
                          Open File
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </ResizablePanel>

              {/* Drag handle between editor and terminal */}
              {consoleOpen && (
                <ResizableHandle withHandle className="bg-[#2d2d2d] hover:bg-[#3e3e3e]" />
              )}

              {/* ── Terminal / Output Panel ── */}
              {consoleOpen && (
                <ResizablePanel defaultSize={30} minSize={10} maxSize={60}>
                  <OutputPanel
                    lines={output}
                    onClear={() => dispatch(clearOutput())}
                    onClose={() => setConsoleOpen(false)}
                  />
                </ResizablePanel>
              )}

            </ResizablePanelGroup>
          </ResizablePanel>

        </ResizablePanelGroup>
      </div>

      {/* ── Status Bar ── */}
      <StatusBar
        language={activeTab?.language ?? 'plaintext'}
        isDirty={activeTab?.isDirty ?? false}
        filePath={activeTab?.path ?? null}
        line={cursorPos.line}
        col={cursorPos.col}
      />
    </div>
  );
}