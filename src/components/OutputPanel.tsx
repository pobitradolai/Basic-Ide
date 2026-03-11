import { useEffect, useRef, useState } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Terminal, X, Trash2 } from 'lucide-react';
import { TerminalPanel } from './TerminalPanel';

interface OutputPanelProps {
  lines: string[];
  onClear: () => void;
  onClose: () => void;
}

export function OutputPanel({ lines, onClear, onClose }: OutputPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'output' | 'terminal'>('output');

  // Auto-scroll only for output tab
  useEffect(() => {
    if (activeTab === 'output') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [lines, activeTab]);



  return (
    <div className="flex flex-col border-t border-[#3c3c3c] bg-[#1e1e1e]" style={{ height: 200 }}>

      {/* Header + Tabs */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-[#3c3c3c] bg-[#252526] shrink-0">

        {/* Tabs */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setActiveTab('output')}
            className={`text-[11px] uppercase tracking-wider px-2 py-1 ${
              activeTab === 'output'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Output
          </button>

          <button
            onClick={() => setActiveTab('terminal')}
            className={`text-[11px] uppercase tracking-wider px-2 py-1 flex items-center gap-1 ${
              activeTab === 'terminal'
                ? 'text-white border-b-2 border-blue-500'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Terminal className="h-3 w-3" />
            Terminal
          </button>

          {activeTab === 'output' && lines.length > 0 && (
            <span className="text-[10px] text-gray-600">
              ({lines.length} lines)
            </span>
          )}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-1">
          {activeTab === 'output' && (
            <button
              onClick={onClear}
              title="Clear output"
              className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-gray-300"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}

          <button
            onClick={onClose}
            title="Close panel"
            className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-gray-300"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'output' ? (
          <ScrollArea className="h-full px-3 py-2">
            {lines.length === 0 ? (
              <p className="text-[12px] text-gray-600 font-mono">
                // Output will appear here...
              </p>
            ) : (
              lines.map((line, i) => (
                <div
                  key={i}
                  className={`text-[12px] font-mono leading-relaxed ${
                    line.startsWith('✗') ? 'text-red-400'
                    : line.startsWith('✓') ? 'text-green-400'
                    : line.startsWith('▶') ? 'text-blue-400'
                    : line.startsWith('📂') ? 'text-yellow-400'
                    : 'text-gray-300'
                  }`}
                >
                  {line || '\u00a0'}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </ScrollArea>
        ) : (
          <TerminalPanel />
        )}
      </div>
    </div>
  );
}