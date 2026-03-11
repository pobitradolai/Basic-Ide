import { useState, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  ChevronRight, ChevronDown,
  Folder, FolderOpen,
  FilePlus, FolderPlus,
  Trash2, RefreshCw,
} from 'lucide-react';
import { FileNode } from '../types/editor';
import { getFileIcon } from '../utils/editorUtils';

// ─── Context Menu ─────────────────────────────────────────────────────────────

interface ContextMenuState {
  x: number;
  y: number;
  node: FileNode;
}

function ContextMenu({
  menu,
  onNewFile,
  onNewFolder,
  onDelete,
  onClose,
}: {
  menu: ContextMenuState;
  onNewFile: (node: FileNode) => void;
  onNewFolder: (node: FileNode) => void;
  onDelete: (node: FileNode) => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 bg-[#252526] border border-[#454545] rounded shadow-xl text-[12px] text-gray-300 py-1 min-w-[160px]"
        style={{ top: menu.y, left: menu.x }}
      >
        {menu.node.type === 'folder' && (
          <>
            <button
              className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-[#094771] text-left"
              onClick={() => { onNewFile(menu.node); onClose(); }}
            >
              <FilePlus className="h-3.5 w-3.5" /> New File
            </button>
            <button
              className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-[#094771] text-left"
              onClick={() => { onNewFolder(menu.node); onClose(); }}
            >
              <FolderPlus className="h-3.5 w-3.5" /> New Folder
            </button>
            <div className="border-t border-[#454545] my-1" />
          </>
        )}
        <button
          className="flex items-center gap-2 w-full px-3 py-1.5 hover:bg-[#5a1d1d] text-red-400 text-left"
          onClick={() => { onDelete(menu.node); onClose(); }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </button>
      </div>
    </>
  );
}

// ─── Inline Name Input ────────────────────────────────────────────────────────

function InlineInput({ onConfirm, onCancel, depth }: {
  onConfirm: (name: string) => void;
  onCancel: () => void;
  depth: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <input
      ref={ref}
      autoFocus
      className="bg-[#3c3c3c] border border-[#007acc] text-white text-[12px] px-2 py-0.5 rounded w-full outline-none"
      style={{ marginLeft: depth * 12 + 20 }}
      onKeyDown={e => {
        if (e.key === 'Enter') onConfirm(ref.current?.value ?? '');
        if (e.key === 'Escape') onCancel();
      }}
      onBlur={() => onCancel()}
    />
  );
}

// ─── Tree Node ────────────────────────────────────────────────────────────────

function TreeNode({
  node,
  depth,
  activeFileId,
  onFileClick,
  onToggle,
  onContextMenu,
}: {
  node: FileNode;
  depth: number;
  activeFileId: string | null;
  onFileClick: (node: FileNode) => void;
  onToggle: (node: FileNode) => void;
  onContextMenu: (e: React.MouseEvent, node: FileNode) => void;
}) {
  const isActive = node.path === activeFileId;
  const indent = depth * 12 + 4;

  if (node.type === 'folder') {
    return (
      <div>
        <button
          onContextMenu={e => onContextMenu(e, node)}
          onClick={() => onToggle(node)}
          className="flex items-center gap-1 w-full py-[3px] text-left hover:bg-[#2a2d2e] rounded-sm text-[13px] text-gray-300 group"
          style={{ paddingLeft: indent }}
        >
          {node.isOpen
            ? <ChevronDown className="h-3 w-3 text-gray-500 shrink-0" />
            : <ChevronRight className="h-3 w-3 text-gray-500 shrink-0" />}
          {node.isOpen
            ? <FolderOpen className="h-3.5 w-3.5 text-[#e8b15a] shrink-0" />
            : <Folder className="h-3.5 w-3.5 text-[#e8b15a] shrink-0" />}
          <span className="truncate ml-1">{node.name}</span>
        </button>
        {node.isOpen && node.children?.map(child => (
          <TreeNode
            key={child.id}
            node={child}
            depth={depth + 1}
            activeFileId={activeFileId}
            onFileClick={onFileClick}
            onToggle={onToggle}
            onContextMenu={onContextMenu}
          />
        ))}
      </div>
    );
  }

  return (
    <button
      onContextMenu={e => onContextMenu(e, node)}
      onClick={() => onFileClick(node)}
      className={`flex items-center gap-1.5 w-full py-[3px] text-left rounded-sm text-[13px] group ${
        isActive
          ? 'bg-[#37373d] text-white'
          : 'text-gray-400 hover:bg-[#2a2d2e] hover:text-gray-200'
      }`}
      style={{ paddingLeft: indent + 16 }}
    >
      {getFileIcon(node.name)}
      <span className="truncate">{node.name}</span>
    </button>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

interface SidebarProps {
  tree: FileNode[];
  rootPath: string | null;
  activeFilePath: string | null;
  isLoading: boolean;
  onFileClick: (node: FileNode) => void;
  onFolderToggle: (node: FileNode) => void;
  onOpenFolder: () => void;
  onNewFile: (parentPath: string, name: string) => void;
  onNewFolder: (parentPath: string, name: string) => void;
  onDelete: (node: FileNode) => void;
  onRefresh: () => void;
}

export function Sidebar({
  tree, rootPath, activeFilePath, isLoading,
  onFileClick, onFolderToggle, onOpenFolder,
  onNewFile, onNewFolder, onDelete, onRefresh,
}: SidebarProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [inlineInput, setInlineInput] = useState<{
    type: 'file' | 'folder';
    parentPath: string;
  } | null>(null);

  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, node });
  };

  const handleNewFileFromContext = (node: FileNode) => {
    setInlineInput({ type: 'file', parentPath: node.path });
  };

  const handleNewFolderFromContext = (node: FileNode) => {
    setInlineInput({ type: 'folder', parentPath: node.path });
  };

  const handleInlineConfirm = (name: string) => {
    if (!name.trim() || !inlineInput) { setInlineInput(null); return; }
    if (inlineInput.type === 'file') onNewFile(inlineInput.parentPath, name.trim());
    else onNewFolder(inlineInput.parentPath, name.trim());
    setInlineInput(null);
  };

  const rootName = rootPath?.split(/[\\/]/).pop() ?? 'Explorer';

  return (
    <div className="flex flex-col w-52 shrink-0 border-r border-[#3c3c3c] bg-[#252526]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#3c3c3c]">
        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
          {rootName}
        </span>
        <div className="flex gap-0.5 shrink-0">
          <button
            title="New File"
            onClick={() => setInlineInput({ type: 'file', parentPath: rootPath ?? '' })}
            className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-gray-300"
          >
            <FilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            title="New Folder"
            onClick={() => setInlineInput({ type: 'folder', parentPath: rootPath ?? '' })}
            className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-gray-300"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
          <button
            title="Refresh"
            onClick={onRefresh}
            className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-gray-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tree */}
      <ScrollArea className="flex-1 py-1">
        {isLoading && (
          <p className="text-[12px] text-gray-500 px-4 py-2">Loading...</p>
        )}

        {!isLoading && tree.length === 0 && (
          <div className="px-4 py-6 text-center">
            <p className="text-[12px] text-gray-600 mb-3">No folder open</p>
            <button
              onClick={onOpenFolder}
              className="text-[12px] text-blue-400 hover:text-blue-300 underline"
            >
              Open Folder
            </button>
          </div>
        )}

        {/* Inline create input at root level */}
        {inlineInput && inlineInput.parentPath === rootPath && (
          <InlineInput
            depth={0}
            onConfirm={handleInlineConfirm}
            onCancel={() => setInlineInput(null)}
          />
        )}

        {tree.map(node => (
          <TreeNode
            key={node.id}
            node={node}
            depth={0}
            activeFileId={activeFilePath}
            onFileClick={onFileClick}
            onToggle={onFolderToggle}
            onContextMenu={handleContextMenu}
          />
        ))}
      </ScrollArea>

      {/* Context menu */}
      {contextMenu && (
        <ContextMenu
          menu={contextMenu}
          onNewFile={handleNewFileFromContext}
          onNewFolder={handleNewFolderFromContext}
          onDelete={onDelete}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}