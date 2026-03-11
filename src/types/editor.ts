export interface FileNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language?: string;
  content?: string;
  children?: FileNode[];
  isOpen?: boolean;
}

export interface Tab {
  id: string;
  fileId: string;
  name: string;
  path: string;
  language: string;
  content: string;
  isDirty: boolean;
}

export type EditorTheme = 'vs-dark' | 'light' | 'hc-black';