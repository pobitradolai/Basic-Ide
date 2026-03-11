import { X, Circle, Plus } from 'lucide-react';
import { Tab } from '../types/editor';
import { getFileIcon } from '../utils/editorUtils';

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string | null;
  onTabClick: (id: string) => void;
  onTabClose: (id: string) => void;
  onNewTab: () => void;
}

export function EditorTabBar({ tabs, activeTabId, onTabClick, onTabClose, onNewTab }: TabBarProps) {
  return (
    <div
      className="flex items-end overflow-x-auto border-b border-[#3c3c3c] bg-[#2d2d2d] shrink-0"
      style={{ minHeight: 35, scrollbarWidth: 'none' }}
    >
      {tabs.map(tab => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            onClick={() => onTabClick(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 border-r border-[#3c3c3c] cursor-pointer text-[12px] shrink-0 group relative ${
              isActive
                ? 'bg-[#1e1e1e] text-white'
                : 'bg-[#2d2d2d] text-gray-400 hover:bg-[#37373d] hover:text-gray-200'
            }`}
            style={{ minWidth: 90, maxWidth: 180 }}
          >
            {/* Active tab top border */}
            {isActive && (
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#007acc]" />
            )}
            {getFileIcon(tab.name)}
            <span className="truncate flex-1">{tab.name}</span>
            {tab.isDirty
              ? (
                <Circle className="h-2 w-2 fill-current text-white shrink-0 opacity-70" />
              ) : (
                <button
                  onClick={e => { e.stopPropagation(); onTabClose(tab.id); }}
                  className="opacity-0 group-hover:opacity-100 hover:bg-white/20 rounded p-0.5 shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              )
            }
            {/* Show X on dirty tabs too when hovering */}
            {tab.isDirty && (
              <button
                onClick={e => { e.stopPropagation(); onTabClose(tab.id); }}
                className="absolute right-1 opacity-0 group-hover:opacity-100 hover:bg-white/20 rounded p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}

      <button
        onClick={onNewTab}
        title="New empty tab"
        className="flex items-center px-2 py-1.5 text-gray-500 hover:text-gray-300 hover:bg-white/5 shrink-0"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}