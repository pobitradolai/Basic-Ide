import { useState, useCallback } from 'react';
import { FileNode, Tab } from '../types/editor';
import { getLanguage, generateId } from '../utils/editorUtils';
import {
  readTextFile, writeTextFile, readDirectory,
  pickFolder, pickFile, pickSavePath,
  createFile as tauriCreateFile,
  createDirectory as tauriCreateDirectory,
  deleteEntry,
  DirEntry,
} from '../utils/tauriApi';

// ─── Convert DirEntry tree → FileNode tree ────────────────────────────────────

function dirEntryToNode(entry: DirEntry): FileNode {
  return {
    id: generateId(),
    name: entry.name,
    path: entry.path,
    type: entry.is_dir ? 'folder' : 'file',
    language: entry.is_dir ? undefined : getLanguage(entry.name),
    isOpen: false,
    children: entry.is_dir
      ? (entry.children ?? []).map(dirEntryToNode)
      : undefined,
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useEditorStore() {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [rootPath, setRootPath] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [output, setOutput] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTab = tabs.find(t => t.id === activeTabId) ?? null;

  const appendOutput = (msg: string) => setOutput(prev => [...prev, msg]);

  // ── Open Folder ─────────────────────────────────────────────────────────────

  const openFolder = useCallback(async () => {
    try {
      const path = await pickFolder();
      if (!path) return;
      setIsLoading(true);
      const entries = await readDirectory(path);
      const nodes = entries.map(dirEntryToNode);
      setTree(nodes);
      setRootPath(path);
      appendOutput(`📂 Opened folder: ${path}`);
    } catch (e: any) {
      setError(e.message);
      appendOutput(`✗ Error opening folder: ${e.message}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Open File (from dialog) ─────────────────────────────────────────────────

  const openFileDialog = useCallback(async () => {
    try {
      const path = await pickFile();
      if (!path) return;
      await openFilePath(path);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  // ── Open File by path ───────────────────────────────────────────────────────

  const openFilePath = useCallback(async (path: string) => {
    const name = path.split(/[\\/]/).pop() ?? path;
    const existing = tabs.find(t => t.path === path);
    if (existing) { setActiveTabId(existing.id); return; }

    try {
      const content = await readTextFile(path);
      const tab: Tab = {
        id: generateId(),
        fileId: path,
        name,
        path,
        language: getLanguage(name),
        content,
        isDirty: false,
      };
      setTabs(prev => [...prev, tab]);
      setActiveTabId(tab.id);
    } catch (e: any) {
      setError(e.message);
      appendOutput(`✗ Cannot open ${name}: ${e.message}`);
    }
  }, [tabs]);

  // ── Open FileNode from sidebar ──────────────────────────────────────────────

  const openFileNode = useCallback(async (node: FileNode) => {
    if (node.type === 'folder') return;
    await openFilePath(node.path);
  }, [openFilePath]);

  // ── Toggle folder in tree ───────────────────────────────────────────────────

  const toggleFolder = useCallback(async (node: FileNode) => {
    const toggleInTree = async (nodes: FileNode[]): Promise<FileNode[]> => {
      return Promise.all(nodes.map(async n => {
        if (n.id !== node.id) {
          return n.children
            ? { ...n, children: await toggleInTree(n.children) }
            : n;
        }
        // If opening and no children loaded yet, fetch from disk
        if (!n.isOpen && (!n.children || n.children.length === 0)) {
          try {
            const entries = await readDirectory(n.path);
            return {
              ...n,
              isOpen: true,
              children: entries.map(dirEntryToNode),
            };
          } catch {
            return { ...n, isOpen: true };
          }
        }
        return { ...n, isOpen: !n.isOpen };
      }));
    };
    setTree(prev => toggleInTree(prev) as unknown as FileNode[]);
    // We need to handle async setTree properly:
    setTree(await toggleInTree(tree));
  }, [tree]);

  // ── Save active tab ─────────────────────────────────────────────────────────

  const saveFile = useCallback(async () => {
    if (!activeTab) return;
    try {
      await writeTextFile(activeTab.path, activeTab.content);
      setTabs(prev => prev.map(t =>
        t.id === activeTab.id ? { ...t, isDirty: false } : t
      ));
      appendOutput(`✓ Saved: ${activeTab.name}`);
    } catch (e: any) {
      appendOutput(`✗ Save failed: ${e.message}`);
    }
  }, [activeTab]);

  // ── Save As ─────────────────────────────────────────────────────────────────

  const saveFileAs = useCallback(async () => {
    if (!activeTab) return;
    try {
      const path = await pickSavePath(activeTab.name);
      if (!path) return;
      await writeTextFile(path, activeTab.content);
      const name = path.split(/[\\/]/).pop() ?? path;
      setTabs(prev => prev.map(t =>
        t.id === activeTab.id
          ? { ...t, path, name, language: getLanguage(name), isDirty: false }
          : t
      ));
      appendOutput(`✓ Saved as: ${path}`);
    } catch (e: any) {
      appendOutput(`✗ Save As failed: ${e.message}`);
    }
  }, [activeTab]);

  // ── New File (in tree) ──────────────────────────────────────────────────────

  const newFile = useCallback(async (parentPath: string, fileName: string) => {
    const path = `${parentPath}/${fileName}`;
    try {
      await tauriCreateFile(path);
      const tab: Tab = {
        id: generateId(),
        fileId: path,
        name: fileName,
        path,
        language: getLanguage(fileName),
        content: '',
        isDirty: false,
      };
      setTabs(prev => [...prev, tab]);
      setActiveTabId(tab.id);
      appendOutput(`✓ Created: ${fileName}`);
    } catch (e: any) {
      appendOutput(`✗ Create failed: ${e.message}`);
    }
  }, []);

  // ── New Folder (in tree) ────────────────────────────────────────────────────

  const newFolder = useCallback(async (parentPath: string, folderName: string) => {
    const path = `${parentPath}/${folderName}`;
    try {
      await tauriCreateDirectory(path);
      appendOutput(`✓ Created folder: ${folderName}`);
    } catch (e: any) {
      appendOutput(`✗ Create folder failed: ${e.message}`);
    }
  }, []);

  // ── Delete entry ────────────────────────────────────────────────────────────

  const deleteFile = useCallback(async (node: FileNode) => {
    try {
      await deleteEntry(node.path);
      setTabs(prev => prev.filter(t => t.path !== node.path));
      appendOutput(`✓ Deleted: ${node.name}`);
    } catch (e: any) {
      appendOutput(`✗ Delete failed: ${e.message}`);
    }
  }, []);

  // ── Editor content change ───────────────────────────────────────────────────

  const handleEditorChange = useCallback((value: string | undefined) => {
    if (!activeTabId || value === undefined) return;
    setTabs(prev => prev.map(t =>
      t.id === activeTabId ? { ...t, content: value, isDirty: true } : t
    ));
  }, [activeTabId]);

  // ── Close tab ───────────────────────────────────────────────────────────────

  const closeTab = useCallback((tabId: string) => {
    setTabs(prev => {
      const idx = prev.findIndex(t => t.id === tabId);
      const next = prev.filter(t => t.id !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(next[Math.min(idx, next.length - 1)]?.id ?? null);
      }
      return next;
    });
  }, [activeTabId]);

  // ── Run JS ──────────────────────────────────────────────────────────────────

  const runCode = useCallback(() => {
    if (!activeTab) return;
    appendOutput(`\n▶ Running ${activeTab.name}...`);
    setTimeout(() => {
      try {
        const logs: string[] = [];
        const mockConsole = { log: (...a: any[]) => logs.push(a.join(' ')) };
        // eslint-disable-next-line no-new-func
        new Function('console', activeTab.content)(mockConsole);
        logs.forEach(l => appendOutput(l));
        if (!logs.length) appendOutput('(no output)');
      } catch (e: any) {
        appendOutput(`✗ ${e.message}`);
      }
    }, 100);
  }, [activeTab]);

  return {
    // State
    tree, rootPath, tabs, activeTabId, activeTab, output, isLoading, error,
    // Actions
    openFolder, openFileDialog, openFileNode, openFilePath,
    toggleFolder, saveFile, saveFileAs, newFile, newFolder, deleteFile,
    handleEditorChange, closeTab, setActiveTabId, runCode,
    clearOutput: () => setOutput([]),
    setError,
  };
}