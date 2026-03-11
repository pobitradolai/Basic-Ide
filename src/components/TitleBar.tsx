import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Play, Save, FolderOpen, FileCode,
  PanelLeft, Terminal, FilePlus,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../utils/editorUtils';

interface TitleBarProps {
  activeLanguage: string;
  hasActiveTab: boolean;
  sidebarOpen: boolean;
  consoleOpen: boolean;
  onOpenFolder: () => void;
  onOpenFile: () => void;
  onSave: () => void;
  onRun: () => void;
  onToggleSidebar: () => void;
  onToggleConsole: () => void;
  onLanguageChange: (lang: string) => void;
}

export function TitleBar({
  activeLanguage,
  hasActiveTab,
  sidebarOpen,
  consoleOpen,
  onOpenFolder,
  onOpenFile,
  onSave,
  onRun,
  onToggleSidebar,
  onToggleConsole,
  onLanguageChange,
}: TitleBarProps) {
  return (
    <div
      className="flex items-center justify-between px-3 border-b border-[#3c3c3c] bg-[#323233] shrink-0"
      style={{ minHeight: 36 }}
    >
      {/* Left */}
      <div className="flex items-center gap-1">
        <FileCode className="h-4 w-4 text-blue-400 shrink-0" />
        <span className="text-[13px] font-semibold text-gray-300 mr-2">Code Editor</span>

        <div className="w-px h-4 bg-[#3c3c3c] mx-1" />

        <button
          onClick={onToggleSidebar}
          title="Toggle Sidebar"
          className={`p-1.5 rounded text-gray-400 hover:bg-white/10 hover:text-gray-200 ${sidebarOpen ? 'text-gray-200' : ''}`}
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onOpenFolder}
          title="Open Folder"
          className="p-1.5 rounded text-gray-400 hover:bg-white/10 hover:text-gray-200 flex items-center gap-1 text-[12px]"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Open Folder</span>
        </button>
        <button
          onClick={onOpenFile}
          title="Open File"
          className="p-1.5 rounded text-gray-400 hover:bg-white/10 hover:text-gray-200 flex items-center gap-1 text-[12px]"
        >
          <FilePlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Open File</span>
        </button>
      </div>

      {/* Right */}
      <div className="flex items-center gap-1.5">
        <Select
          value={activeLanguage}
          onValueChange={onLanguageChange}
          disabled={!hasActiveTab}
        >
          <SelectTrigger className="h-6 w-[120px] text-[11px] bg-[#3c3c3c] border-[#555] text-gray-300 px-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#252526] border-[#3c3c3c] text-gray-300">
            {SUPPORTED_LANGUAGES.map(l => (
              <SelectItem key={l} value={l} className="text-[12px]">{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <button
          onClick={onToggleConsole}
          title="Toggle Output"
          className={`p-1.5 rounded text-gray-400 hover:bg-white/10 hover:text-gray-200 ${consoleOpen ? 'text-blue-400' : ''}`}
        >
          <Terminal className="h-3.5 w-3.5" />
        </button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onSave}
          disabled={!hasActiveTab}
          className="h-6 px-2 text-[12px] text-gray-400 hover:text-white hover:bg-white/10 gap-1"
        >
          <Save className="h-3 w-3" /> Save
        </Button>

        <Button
          size="sm"
          onClick={onRun}
          disabled={!hasActiveTab}
          className="h-6 px-2 text-[12px] bg-[#0e7a0d] hover:bg-[#1a9e19] text-white gap-1 border-0"
        >
          <Play className="h-3 w-3" /> Run
        </Button>
      </div>
    </div>
  );
}