import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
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

// ─── State Interface ──────────────────────────────────────────────────────────
interface EditorState {
  tree: FileNode[];
  rootPath: string | null;
  tabs: Tab[];
  activeTabId: string | null;
  output: string[];
  isLoading: boolean;
  error: string | null;
}

const initialState: EditorState = {
  tree: [],
  rootPath: null,
  tabs: [],
  activeTabId: null,
  output: [],
  isLoading: false,
  error: null,
};

// ─── Async Thunks ────────────────────────────────────────────────────────────

// Open Folder
export const openFolder = createAsyncThunk(
  'editor/openFolder',
  async (_, { rejectWithValue }) => {
    try {
      const path = await pickFolder();
      if (!path) return null;
      const entries = await readDirectory(path);
      const nodes = entries.map(dirEntryToNode);
      return { path, nodes };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Refresh Folder
export const refreshFolder = createAsyncThunk(
  'editor/refreshFolder',
  async (path: string, { rejectWithValue }) => {
    try {
      const entries = await readDirectory(path);
      return entries.map(dirEntryToNode);
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Open File from dialog
export const openFileDialog = createAsyncThunk(
  'editor/openFileDialog',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const path = await pickFile();
      if (!path) return null;
      await dispatch(openFilePath(path)).unwrap();
      return null;
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Open File by path
export const openFilePath = createAsyncThunk(
  'editor/openFilePath',
  async (path: string, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { editor: EditorState };
      const existing = state.editor.tabs.find(t => t.path === path);
      if (existing) return { existingId: existing.id };

      const name = path.split(/[\\/]/).pop() ?? path;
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
      return { tab };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Toggle Folder
export const toggleFolder = createAsyncThunk(
  'editor/toggleFolder',
  async (node: FileNode, { rejectWithValue }) => {
    try {
      // If opening and no children loaded yet, fetch from disk
      if (!node.isOpen && (!node.children || node.children.length === 0)) {
        const entries = await readDirectory(node.path);
        const children = entries.map(dirEntryToNode);
        return { nodeId: node.id, isOpen: true, children };
      }
      return { nodeId: node.id, isOpen: !node.isOpen };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Save File
export const saveFile = createAsyncThunk(
  'editor/saveFile',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { editor: EditorState };
      const activeTab = state.editor.tabs.find(t => t.id === state.editor.activeTabId);
      if (!activeTab) return null;
      
      await writeTextFile(activeTab.path, activeTab.content);
      return { tabId: activeTab.id };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Save File As
export const saveFileAs = createAsyncThunk(
  'editor/saveFileAs',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { editor: EditorState };
      const activeTab = state.editor.tabs.find(t => t.id === state.editor.activeTabId);
      if (!activeTab) return null;
      
      const path = await pickSavePath(activeTab.name);
      if (!path) return null;
      
      await writeTextFile(path, activeTab.content);
      const name = path.split(/[\\/]/).pop() ?? path;
      
      return { tabId: activeTab.id, path, name };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// New File
export const newFile = createAsyncThunk(
  'editor/newFile',
  async ({ parentPath, fileName }: { parentPath: string; fileName: string }, { rejectWithValue }) => {
    try {
      const path = `${parentPath}/${fileName}`;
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
      return { tab };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// New Folder
export const newFolder = createAsyncThunk(
  'editor/newFolder',
  async ({ parentPath, folderName }: { parentPath: string; folderName: string }, { rejectWithValue }) => {
    try {
      const path = `${parentPath}/${folderName}`;
      await tauriCreateDirectory(path);
      return { message: `✓ Created folder: ${folderName}` };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Delete Entry
export const deleteEntry_ = createAsyncThunk(
  'editor/deleteEntry',
  async (node: FileNode, { rejectWithValue }) => {
    try {
      await deleteEntry(node.path);
      return { path: node.path, name: node.name };
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

// Run Code
export const runCode = createAsyncThunk(
  'editor/runCode',
  async (_, { getState }) => {
    const state = getState() as { editor: EditorState };
    const activeTab = state.editor.tabs.find(t => t.id === state.editor.activeTabId);
    if (!activeTab) return { logs: [] };

    const logs: string[] = [];
    try {
      const mockConsole = { log: (...a: any[]) => logs.push(a.join(' ')) };
      // eslint-disable-next-line no-new-func
      new Function('console', activeTab.content)(mockConsole);
    } catch (e: any) {
      logs.push(`✗ ${e.message}`);
    }
    return { logs };
  }
);

// ─── Slice ───────────────────────────────────────────────────────────────────
const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    setActiveTabId: (state, action: PayloadAction<string | null>) => {
      state.activeTabId = action.payload;
    },
    
    handleEditorChange: (state, action: PayloadAction<string | undefined>) => {
      if (!state.activeTabId || action.payload === undefined) return;
      const tab = state.tabs.find(t => t.id === state.activeTabId);
      if (tab) {
        tab.content = action.payload;
        tab.isDirty = true;
      }
    },
    
    closeTab: (state, action: PayloadAction<string>) => {
      const idx = state.tabs.findIndex(t => t.id === action.payload);
      state.tabs = state.tabs.filter(t => t.id !== action.payload);
      
      if (state.activeTabId === action.payload) {
        const nextTab = state.tabs[Math.min(idx, state.tabs.length - 1)];
        state.activeTabId = nextTab?.id ?? null;
      }
    },
    
    clearOutput: (state) => {
      state.output = [];
    },
    
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    
    appendOutput: (state, action: PayloadAction<string>) => {
      state.output.push(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      // Open Folder
      .addCase(openFolder.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(openFolder.fulfilled, (state, action) => {
        state.isLoading = false;
        if (action.payload) {
          state.tree = action.payload.nodes;
          state.rootPath = action.payload.path;
          state.output.push(`📂 Opened folder: ${action.payload.path}`);
        }
      })
      .addCase(openFolder.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.output.push(`✗ Error opening folder: ${action.payload}`);
      })
      
      // Refresh Folder
      .addCase(refreshFolder.fulfilled, (state, action) => {
        state.tree = action.payload;
      })
      
      // Open File Path
      .addCase(openFilePath.fulfilled, (state, action) => {
        if (action.payload?.existingId) {
          state.activeTabId = action.payload.existingId;
        } else if (action.payload?.tab) {
          state.tabs.push(action.payload.tab);
          state.activeTabId = action.payload.tab.id;
        }
      })
      .addCase(openFilePath.rejected, (state, action) => {
        state.error = action.payload as string;
        state.output.push(`✗ Cannot open file: ${action.payload}`);
      })
      
      // Toggle Folder
      .addCase(toggleFolder.fulfilled, (state, action) => {
        const updateNode = (nodes: FileNode[]): FileNode[] => {
          return nodes.map(node => {
            if (node.id === action.payload.nodeId) {
              return {
                ...node,
                isOpen: action.payload.isOpen,
                children: action.payload.children || node.children,
              };
            }
            if (node.children) {
              return { ...node, children: updateNode(node.children) };
            }
            return node;
          });
        };
        state.tree = updateNode(state.tree);
      })
      
      // Save File
      .addCase(saveFile.fulfilled, (state, action) => {
        if (action.payload) {
          const tab = state.tabs.find(t => t.id === action.payload?.tabId);
          if (tab) {
            tab.isDirty = false;
            state.output.push(`✓ Saved: ${tab.name}`);
          }
        }
      })
      .addCase(saveFile.rejected, (state, action) => {
        state.output.push(`✗ Save failed: ${action.payload}`);
      })
      
      // Save File As
      .addCase(saveFileAs.fulfilled, (state, action) => {
        if (action.payload) {
          const tab = state.tabs.find(t => t.id === action.payload?.tabId);
          if (tab) {
            tab.path = action.payload.path;
            tab.name = action.payload.name;
            tab.language = getLanguage(action.payload.name);
            tab.isDirty = false;
            state.output.push(`✓ Saved as: ${action.payload.path}`);
          }
        }
      })
      .addCase(saveFileAs.rejected, (state, action) => {
        state.output.push(`✗ Save As failed: ${action.payload}`);
      })
      
      // New File
      .addCase(newFile.fulfilled, (state, action) => {
        if (action.payload) {
          state.tabs.push(action.payload.tab);
          state.activeTabId = action.payload.tab.id;
          state.output.push(`✓ Created: ${action.payload.tab.name}`);
        }
      })
      .addCase(newFile.rejected, (state, action) => {
        state.output.push(`✗ Create failed: ${action.payload}`);
      })
      
      // New Folder
      .addCase(newFolder.fulfilled, (state, action) => {
        if (action.payload) {
          state.output.push(action.payload.message);
        }
      })
      .addCase(newFolder.rejected, (state, action) => {
        state.output.push(`✗ Create folder failed: ${action.payload}`);
      })
      
      // Delete Entry
      .addCase(deleteEntry_.fulfilled, (state, action) => {
        if (action.payload) {
          state.tabs = state.tabs.filter(t => t.path !== action.payload?.path);
          state.output.push(`✓ Deleted: ${action.payload.name}`);
          // Note: Tree update would require refreshing the folder or implementing recursive delete
        }
      })
      .addCase(deleteEntry_.rejected, (state, action) => {
        state.output.push(`✗ Delete failed: ${action.payload}`);
      })
      
      // Run Code
      .addCase(runCode.fulfilled, (state, action) => {
        const activeTab = state.tabs.find(t => t.id === state.activeTabId);
        if (activeTab) {
          state.output.push(`\n▶ Running ${activeTab.name}...`);
          action.payload.logs.forEach(log => state.output.push(log));
          if (action.payload.logs.length === 0) {
            state.output.push('(no output)');
          }
        }
      });
  },
});

// ─── Actions ─────────────────────────────────────────────────────────────────
export const {
  setActiveTabId,
  handleEditorChange,
  closeTab,
  clearOutput,
  setError,
  appendOutput,
} = editorSlice.actions;

// ─── Selectors ───────────────────────────────────────────────────────────────
export const selectTree = (state: { editor: EditorState }) => state.editor.tree;
export const selectRootPath = (state: { editor: EditorState }) => state.editor.rootPath;
export const selectTabs = (state: { editor: EditorState }) => state.editor.tabs;
export const selectActiveTabId = (state: { editor: EditorState }) => state.editor.activeTabId;
export const selectActiveTab = (state: { editor: EditorState }) => 
  state.editor.tabs.find(t => t.id === state.editor.activeTabId) ?? null;
export const selectOutput = (state: { editor: EditorState }) => state.editor.output;
export const selectIsLoading = (state: { editor: EditorState }) => state.editor.isLoading;
export const selectError = (state: { editor: EditorState }) => state.editor.error;

export default editorSlice.reducer;