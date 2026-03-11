import { useEffect, useRef, useState, useCallback } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { invoke } from "@tauri-apps/api/core";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Plus,
  X,
  Trash2,
  Copy,
  SplitSquareHorizontal,
  Maximize2,
  Minimize2,
  TerminalSquare,
  MoreHorizontal,
  Circle,
} from "lucide-react";

// ─── VS Code theme ────────────────────────────────────────────────────────────

const VSCODE_THEME = {
  background: "#1e1e1e",
  foreground: "#cccccc",
  black: "#000000",
  red: "#cd3131",
  green: "#0dbc79",
  yellow: "#e5e510",
  blue: "#2472c8",
  magenta: "#bc3fbc",
  cyan: "#11a8cd",
  white: "#e5e5e5",
  brightBlack: "#666666",
  brightRed: "#f14c4c",
  brightGreen: "#23d18b",
  brightYellow: "#f5f543",
  brightBlue: "#3b8eea",
  brightMagenta: "#d670d6",
  brightCyan: "#29b8db",
  brightWhite: "#e5e5e5",
  cursor: "#aeafad",
  cursorAccent: "#1e1e1e",
  selectionBackground: "#264f78",
};

const FONT_FAMILY =
  '"Cascadia Code", "JetBrains Mono", "Fira Code", "Consolas", monospace';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TabMeta {
  id: string;
  cwd: string;
  isRunning: boolean;
}

// Stable instance stored in a ref — never re-created on renders
interface TabInstance {
  id: string;
  term: Terminal;
  fit: FitAddon;
  history: string[];
  cwd: string;           // live value inside onData closure
}

const mkId = () => `t${Date.now()}`;

function writePrompt(term: Terminal, cwd: string) {
  term.write(`\r\n\x1b[1;32m${cwd}\x1b[0m \x1b[1;36m❯\x1b[0m `);
}

// ─── TerminalPanel ────────────────────────────────────────────────────────────

export function TerminalPanel() {
  // UI state — drives renders
  const [tabs, setTabs]         = useState<TabMeta[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [maximized, setMaximized] = useState(false);

  // Stable instances map — never triggers re-render
  const instances = useRef<Map<string, TabInstance>>(new Map());

  // DOM container refs per tab id
  const containerRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // ── Mount xterm into a DOM node ──────────────────────────────────────────
  const mountTerminal = useCallback((id: string, node: HTMLDivElement) => {
    // Already mounted
    if (instances.current.has(id)) return;

    const term = new Terminal({
      theme: VSCODE_THEME,
      fontFamily: FONT_FAMILY,
      fontSize: 13,
      lineHeight: 1.45,
      cursorBlink: true,
      cursorStyle: "block",
      scrollback: 5000,
      convertEol: true,
      rightClickSelectsWord: true,
    });

    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon());
    term.open(node);
    setTimeout(() => fit.fit(), 30);

    const instance: TabInstance = {
      id,
      term,
      fit,
      history: [],
      cwd: "~",
    };
    instances.current.set(id, instance);

    // ── Welcome ────────────────────────────────────────────────────────────
    term.writeln("\x1b[1;34m  ──────────────────────────────────────\x1b[0m");
    term.writeln("\x1b[1;37m   IDE Terminal  \x1b[90m(Tauri + xterm.js)\x1b[0m");
    term.writeln("\x1b[1;34m  ──────────────────────────────────────\x1b[0m");
    writePrompt(term, instance.cwd);

    // ── Per-terminal mutable state (lives inside closure — never stale) ───
    let cmdBuf  = "";
    let histIdx = -1;

    // ── onData handler ─────────────────────────────────────────────────────
    term.onData(async (data: string) => {
      const code = data.charCodeAt(0);

      // Ctrl+C
      if (data === "\x03") {
        term.write("^C");
        cmdBuf  = "";
        histIdx = -1;
        writePrompt(term, instance.cwd);
        return;
      }

      // Ctrl+L
      if (data === "\x0c") {
        term.clear();
        writePrompt(term, instance.cwd);
        return;
      }

      // Enter
      if (code === 13) {
        term.write("\r\n");
        if (cmdBuf.trim()) {
          instance.history.unshift(cmdBuf);
          histIdx = -1;
          await execCommand(instance, cmdBuf);
        } else {
          writePrompt(term, instance.cwd);
        }
        cmdBuf = "";
        return;
      }

      // Backspace
      if (code === 127) {
        if (cmdBuf.length > 0) {
          cmdBuf = cmdBuf.slice(0, -1);
          term.write("\b \b");
        }
        return;
      }

      // Arrow Up — history prev
      if (data === "\x1b[A") {
        if (!instance.history.length) return;
        histIdx = Math.min(histIdx + 1, instance.history.length - 1);
        const entry = instance.history[histIdx] ?? "";
        term.write("\b \b".repeat(cmdBuf.length));
        cmdBuf = entry;
        term.write(cmdBuf);
        return;
      }

      // Arrow Down — history next
      if (data === "\x1b[B") {
        histIdx = Math.max(histIdx - 1, -1);
        const entry = histIdx >= 0 ? instance.history[histIdx] : "";
        term.write("\b \b".repeat(cmdBuf.length));
        cmdBuf = entry;
        term.write(cmdBuf);
        return;
      }

      // Ignore bare escape / other escape sequences
      if (code === 27) return;

      // Printable character
      cmdBuf += data;
      term.write(data);
    });

    // Resize observer
    const ro = new ResizeObserver(() => fit.fit());
    ro.observe(node);
    (node as any).__ro = ro;
  }, []);

  // ── Execute a command ─────────────────────────────────────────────────────
  async function execCommand(instance: TabInstance, cmd: string) {
    const { term, id } = instance;
    const trimmed = cmd.trim();

    if (trimmed === "clear" || trimmed === "cls") {
      term.clear();
      writePrompt(term, instance.cwd);
      return;
    }
    if (trimmed === "exit") {
      term.writeln("\x1b[90mSession ended.\x1b[0m");
      return;
    }

    // Mark running
    setTabs((p) => p.map((t) => (t.id === id ? { ...t, isRunning: true } : t)));

    try {
      const isCd = trimmed === "cd" || trimmed.startsWith("cd ");
      // Append `&& cd` so Windows cmd prints the new directory
      const shellCmd = isCd ? `${trimmed} && cd` : trimmed;

      const result: string = await invoke("run_cmd", { command: shellCmd });
      const output = result.trimEnd();

      if (isCd) {
        const lines = output.split(/\r?\n/).filter(Boolean);
        if (lines.length) {
          const newCwd = lines[lines.length - 1].trim();
          instance.cwd = newCwd;
          setTabs((p) =>
            p.map((t) => (t.id === id ? { ...t, cwd: newCwd } : t))
          );
          const rest = lines.slice(0, -1).join("\r\n");
          if (rest) term.writeln(`\r${rest}`);
        }
      } else {
        if (output) {
          output.split(/\r?\n/).forEach((line) => term.writeln(`\r${line}`));
        }
      }
    } catch (err) {
      term.writeln(`\r\x1b[31mError: ${err}\x1b[0m`);
    } finally {
      setTabs((p) =>
        p.map((t) => (t.id === id ? { ...t, isRunning: false } : t))
      );
      writePrompt(term, instance.cwd);
    }
  }

  // ── Create tab ────────────────────────────────────────────────────────────
  const createTab = useCallback(() => {
    const id = mkId();
    setTabs((p) => [...p, { id, cwd: "~", isRunning: false }]);
    setActiveId(id);
  }, []);

  // ── Close tab ─────────────────────────────────────────────────────────────
  const closeTab = useCallback((id: string) => {
    const inst = instances.current.get(id);
    if (inst) {
      inst.term.dispose();
      instances.current.delete(id);
    }
    const node = containerRefs.current.get(id);
    if (node && (node as any).__ro) (node as any).__ro.disconnect();
    containerRefs.current.delete(id);

    setTabs((p) => {
      const next = p.filter((t) => t.id !== id);
      setActiveId((prev) => {
        if (prev !== id) return prev;
        return next[next.length - 1]?.id ?? "";
      });
      return next;
    });
  }, []);

  // ── Clear active terminal ─────────────────────────────────────────────────
  const clearActive = useCallback(() => {
    instances.current.get(activeId)?.term.clear();
  }, [activeId]);

  // ── Copy selection ────────────────────────────────────────────────────────
  const copySelection = useCallback(() => {
    const sel = instances.current.get(activeId)?.term.getSelection();
    if (sel) navigator.clipboard.writeText(sel);
  }, [activeId]);

  // ── First tab on mount ────────────────────────────────────────────────────
  useEffect(() => { createTab(); }, []); // eslint-disable-line

  // ── Ctrl+Shift+` → new terminal ───────────────────────────────────────────
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "`") {
        e.preventDefault();
        createTab();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [createTab]);

  // ── Re-fit when switching tabs ────────────────────────────────────────────
  useEffect(() => {
    setTimeout(() => instances.current.get(activeId)?.fit.fit(), 30);
  }, [activeId]);

  // ── Attach terminal when container div mounts ─────────────────────────────
  const setContainerRef = useCallback(
    (id: string) => (node: HTMLDivElement | null) => {
      if (!node) return;
      containerRefs.current.set(id, node);
      mountTerminal(id, node);
    },
    [mountTerminal]
  );

  const activeTab = tabs.find((t) => t.id === activeId);

  return (
    <TooltipProvider delayDuration={400}>
      <div
        className={cn(
          "flex flex-col bg-[#1e1e1e] text-[#cccccc] overflow-hidden",
          maximized ? "fixed inset-0 z-50" : "w-full h-full"
        )}
      >
        {/* ── Tab bar ───────────────────────────────────────────────────── */}
        <div className="flex items-center h-[35px] shrink-0 bg-[#252526] border-t border-[#3c3c3c] select-none">
          <span className="text-[10px] font-semibold tracking-widest text-[#bbb] px-3 uppercase whitespace-nowrap">
            Terminal
          </span>

          {/* Scrollable tab list */}
          <div className="flex items-center flex-1 overflow-x-auto h-full" style={{ scrollbarWidth: "none" }}>
            {tabs.map((tab) => {
              const isActive = tab.id === activeId;
              return (
                <div
                  key={tab.id}
                  onClick={() => setActiveId(tab.id)}
                  className={cn(
                    "group relative flex items-center gap-1.5 px-3 h-full cursor-pointer text-[12px]",
                    "border-r border-[#3c3c3c] transition-colors duration-100 whitespace-nowrap",
                    isActive
                      ? "bg-[#1e1e1e] text-white"
                      : "bg-[#2d2d2d] text-[#9d9d9d] hover:bg-[#2a2a2a] hover:text-[#ccc]"
                  )}
                >
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[1px] bg-[#007acc]" />
                  )}
                  <TerminalSquare size={12} className="text-[#007acc] shrink-0" />
                  <span>bash</span>
                  {tab.isRunning && (
                    <Circle size={6} className="fill-[#23d18b] text-[#23d18b] animate-pulse" />
                  )}
                  {tabs.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}
                      className="flex items-center justify-center rounded p-0.5 opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity hover:bg-white/10"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="flex items-center gap-0.5 px-1.5 shrink-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-6 w-6 text-[#ccc] hover:text-white hover:bg-white/10"
                  onClick={createTab}>
                  <Plus size={14} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                New Terminal <kbd className="ml-1 opacity-60 text-[10px]">Ctrl+Shift+`</kbd>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-6 w-6 text-[#ccc] hover:text-white hover:bg-white/10"
                  onClick={createTab}>
                  <SplitSquareHorizontal size={13} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">Split Terminal</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-6 w-6 text-[#ccc] hover:text-white hover:bg-white/10"
                  onClick={clearActive}>
                  <Trash2 size={13} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">Clear Terminal</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-6 w-6 text-[#ccc] hover:text-white hover:bg-white/10"
                  onClick={() => setMaximized((v) => !v)}>
                  {maximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                {maximized ? "Restore Panel" : "Maximize Panel"}
              </TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-6 w-6 text-[#ccc] hover:text-white hover:bg-white/10">
                  <MoreHorizontal size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end"
                className="bg-[#252526] border-[#3c3c3c] text-[#cccccc] text-xs min-w-[180px]">
                <DropdownMenuItem
                  className="hover:bg-[#094771] focus:bg-[#094771] cursor-pointer gap-2"
                  onClick={createTab}>
                  <Plus size={12} /> New Terminal
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="hover:bg-[#094771] focus:bg-[#094771] cursor-pointer gap-2"
                  onClick={clearActive}>
                  <Trash2 size={12} /> Clear Terminal
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-[#3c3c3c]" />
                <DropdownMenuItem
                  className="hover:bg-[#094771] focus:bg-[#094771] cursor-pointer gap-2"
                  onClick={copySelection}>
                  <Copy size={12} /> Copy Selection
                </DropdownMenuItem>
                {tabs.length > 1 && (
                  <>
                    <DropdownMenuSeparator className="bg-[#3c3c3c]" />
                    <DropdownMenuItem
                      className="hover:bg-[#094771] focus:bg-[#094771] cursor-pointer gap-2 text-[#f14c4c]"
                      onClick={() => activeId && closeTab(activeId)}>
                      <X size={12} /> Kill Terminal
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* ── Status bar ────────────────────────────────────────────────── */}
        {activeTab && (
          <div className="flex items-center gap-3 px-3 py-[2px] bg-[#007acc] shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] text-white/90">
              <TerminalSquare size={11} />
              <span className="font-semibold">bash</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-white/70 font-mono">
              <span>📁</span>
              <span className="truncate max-w-[360px]">{activeTab.cwd}</span>
            </div>
            {activeTab.isRunning && (
              <Badge variant="secondary"
                className="ml-auto text-[10px] h-4 px-1.5 bg-white/20 text-white border-0 animate-pulse">
                running…
              </Badge>
            )}
          </div>
        )}

        {/* ── Terminal containers ───────────────────────────────────────── */}
        <div className="relative flex-1 overflow-hidden">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              ref={setContainerRef(tab.id)}
              className={cn(
                "absolute inset-0",
                tab.id !== activeId && "invisible pointer-events-none"
              )}
              style={{ padding: "6px 8px", boxSizing: "border-box" }}
            />
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}