import { FileCode, FileText, File, FileJson } from 'lucide-react';
import React from 'react';

export const LANGUAGE_MAP: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  py: 'python',
  html: 'html',
  css: 'css',
  scss: 'scss',
  json: 'json',
  md: 'markdown',
  txt: 'plaintext',
  rs: 'rust',
  cpp: 'cpp',
  c: 'c',
  go: 'go',
  java: 'java',
  sh: 'shell',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  xml: 'xml',
  sql: 'sql',
};

export function getLanguage(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return LANGUAGE_MAP[ext] ?? 'plaintext';
}

export function getFileIcon(name: string): React.ReactNode {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (['ts', 'tsx'].includes(ext))
    return React.createElement(FileCode, { className: 'h-3.5 w-3.5 text-blue-400 shrink-0' });
  if (['js', 'jsx'].includes(ext))
    return React.createElement(FileCode, { className: 'h-3.5 w-3.5 text-yellow-400 shrink-0' });
  if (ext === 'py')
    return React.createElement(FileCode, { className: 'h-3.5 w-3.5 text-green-400 shrink-0' });
  if (ext === 'rs')
    return React.createElement(FileCode, { className: 'h-3.5 w-3.5 text-orange-400 shrink-0' });
  if (ext === 'json')
    return React.createElement(FileJson, { className: 'h-3.5 w-3.5 text-yellow-300 shrink-0' });
  if (['md', 'txt'].includes(ext))
    return React.createElement(FileText, { className: 'h-3.5 w-3.5 text-gray-400 shrink-0' });
  if (['html', 'css', 'scss'].includes(ext))
    return React.createElement(FileCode, { className: 'h-3.5 w-3.5 text-pink-400 shrink-0' });
  return React.createElement(File, { className: 'h-3.5 w-3.5 text-gray-400 shrink-0' });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const SUPPORTED_LANGUAGES = [
  'javascript', 'typescript', 'python', 'html',
  'css', 'scss', 'json', 'markdown', 'rust',
  'cpp', 'c', 'go', 'java', 'shell', 'yaml', 'sql',
];