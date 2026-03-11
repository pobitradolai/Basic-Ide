/**
 * tauriApi.ts
 * All Tauri invoke() wrappers for file system operations.
 *
 * Requires in Cargo.toml:
 *   tauri-plugin-opener = "2"           ← already default in new projects
 *   serde = { version = "1", features = ["derive"] }
 *
 * For file dialogs install the dialog plugin:
 *   npm run tauri add dialog
 *   (adds tauri-plugin-dialog to Cargo.toml automatically)
 */

import { invoke } from '@tauri-apps/api/core';

// ─── Re-export invoke so hooks don't import from core directly ────────────────

export { invoke };

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DirEntry {
  name: string;
  path: string;
  is_dir: boolean;
  children?: DirEntry[];
}

// ─── File Commands ────────────────────────────────────────────────────────────

export async function readTextFile(path: string): Promise<string> {
  return invoke<string>('read_text_file', { path });
}

export async function writeTextFile(path: string, content: string): Promise<void> {
  return invoke<void>('write_text_file', { path, content });
}

export async function readDirectory(path: string): Promise<DirEntry[]> {
  return invoke<DirEntry[]>('read_directory', { path });
}

// Note: named create_file_cmd in Rust to avoid clash with std::fs::create_file
export async function createFile(path: string): Promise<void> {
  return invoke<void>('create_file_cmd', { path });
}

export async function createDirectory(path: string): Promise<void> {
  return invoke<void>('create_directory', { path });
}

export async function deleteEntry(path: string): Promise<void> {
  return invoke<void>('delete_entry', { path });
}

export async function renameEntry(oldPath: string, newPath: string): Promise<void> {
  return invoke<void>('rename_entry', { oldPath, newPath });
}

// ─── Dialog Helpers ───────────────────────────────────────────────────────────
// Requires: npm run tauri add dialog

export async function pickFolder(): Promise<string | null> {
  try {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const result = await open({ directory: true, multiple: false, title: 'Open Folder' });
    return typeof result === 'string' ? result : null;
  } catch (e) {
    console.error('Dialog plugin not available. Run: npm run tauri add dialog', e);
    return null;
  }
}

export async function pickFile(): Promise<string | null> {
  try {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const result = await open({ multiple: false, title: 'Open File' });
    return typeof result === 'string' ? result : null;
  } catch (e) {
    console.error('Dialog plugin not available. Run: npm run tauri add dialog', e);
    return null;
  }
}

export async function pickSavePath(defaultName: string): Promise<string | null> {
  try {
    const { save } = await import('@tauri-apps/plugin-dialog');
    return await save({ defaultPath: defaultName, title: 'Save File As' }) as string | null;
  } catch (e) {
    console.error('Dialog plugin not available. Run: npm run tauri add dialog', e);
    return null;
  }
}