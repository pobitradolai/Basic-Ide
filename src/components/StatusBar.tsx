import { GitBranch } from 'lucide-react';

interface StatusBarProps {
  language: string;
  isDirty: boolean;
  filePath: string | null;
  line?: number;
  col?: number;
}

export function StatusBar({ language, isDirty, filePath, line = 1, col = 1 }: StatusBarProps) {
  return (
    <div
      className="flex items-center justify-between px-3 text-white text-[11px] shrink-0"
      style={{ minHeight: 22, background: '#007acc' }}
    >
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1">
          <GitBranch className="h-3 w-3" />
          main
        </span>
        {filePath && (
          <span className="opacity-80 truncate max-w-[300px]">{filePath}</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {isDirty && <span className="opacity-80">● Unsaved</span>}
        <span>Ln {line}, Col {col}</span>
        <span>{language}</span>
        <span>UTF-8</span>
      </div>
    </div>
  );
}