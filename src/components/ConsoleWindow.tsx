import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { RuntimeEvent, Settings } from "../types";
import { createInputBuffer, enqueueInput, endInput } from "../runtime/input";
import { Icon } from "./Icon";
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RunSession {
  id: string;
  module: WebAssembly.Module;
  name: string;
}
interface Props {
  session: RunSession;
  settings: Settings;
  onClose: () => void;
  onStatus: (s: string) => void;
  onFinish: () => void;
}
function initialRect(): Rect {
  try {
    const r = JSON.parse(localStorage.getItem("devcpp-console-rect") || "null");
    if (r)
      return {
        x: Math.max(0, Math.min(r.x, innerWidth - 320)),
        y: Math.max(0, Math.min(r.y, innerHeight - 150)),
        w: Math.min(r.w, innerWidth),
        h: Math.min(r.h, innerHeight),
      };
  } catch {}
  return {
    x: Math.round(innerWidth * 0.3),
    y: Math.round(innerHeight * 0.26),
    w: Math.min(900, innerWidth * 0.67),
    h: Math.min(520, innerHeight * 0.68),
  };
}
export function ConsoleWindow({
  session,
  settings,
  onClose,
  onStatus,
  onFinish,
}: Props) {
  const [rect, setRect] = useState<Rect>(initialRect),
    [maximized, setMaximized] = useState(false),
    [minimized, setMinimized] = useState(false),
    [finished, setFinished] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    terminal = useRef<Terminal | null>(null),
    worker = useRef<Worker | null>(null),
    stop = useRef<() => void>(() => {});
  const latest = useRef({ onClose, onStatus, onFinish });
  latest.current = { onClose, onStatus, onFinish };
  const path = `C:\\Users\\${settings.username}\\${settings.directory.replace(/[\\/]+$/, "")}\\${session.name.replace(/\.[^.]+$/, "")}.exe`;
  useEffect(() => {
    localStorage.setItem("devcpp-console-rect", JSON.stringify(rect));
  }, [rect]);
  useEffect(() => {
    const term = new Terminal({
      fontFamily: '"NSimSun", "SimSun", "Courier New", monospace',
      fontSize: 16,
      lineHeight: 1,
      letterSpacing: 0,
      cursorStyle: "block",
      cursorBlink: true,
      convertEol: true,
      scrollback: 5000,
      screenReaderMode: true,
      theme: {
        background: "#0C0C0C",
        foreground: "#CCCCCC",
        cursor: "#CCCCCC",
        selectionBackground: "#FFFFFF55",
      },
      allowProposedApi: false,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host.current!);
    fit.fit();
    term.focus();
    terminal.current = term;
    const observer = new ResizeObserver(() => {
      try {
        if (host.current?.clientWidth) fit.fit();
      } catch {}
    });
    observer.observe(host.current!);
    const input = createInputBuffer();
    let line = "",
      isDone = false,
      exitAt = 0,
      waiting = false,
      activeSince = performance.now(),
      activeMs = 0;
    const w = new Worker(
      new URL("../workers/runtime.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.current = w;
    const transition = (next: boolean) => {
      if (next === waiting) return;
      const now = performance.now();
      if (next) activeMs += now - activeSince;
      else activeSince = now;
      waiting = next;
    };
    const finish = (code: number | null, elapsed: number, message?: string) => {
      if (isDone) return;
      isDone = true;
      exitAt = performance.now();
      w.terminate();
      worker.current = null;
      clearInterval(timer);
      setFinished(true);
      if (message) term.write("\r\n" + message + "\r\n");
      if (code !== null)
        term.write(
          `\r\n--------------------------------\r\nProcess exited after ${elapsed.toFixed(3)} seconds with return value ${code}\r\n`,
        );
      term.write("请按任意键继续. . .");
      latest.current.onStatus(
        code === null ? "程序已停止" : "程序返回值 " + code,
      );
      latest.current.onFinish();
    };
    const started = performance.now();
    stop.current = () =>
      finish(null, (performance.now() - started) / 1000, "程序已由用户终止。");
    const timer = setInterval(() => {
      if (
        !waiting &&
        activeMs + performance.now() - activeSince >
          settings.runLimitSeconds * 1000
      )
        finish(
          null,
          (performance.now() - started) / 1000,
          "程序执行超过 " +
            settings.runLimitSeconds +
            " 秒（不含等待输入），已停止。",
        );
    }, 250);
    w.onmessage = ({ data: event }: MessageEvent<RuntimeEvent>) => {
      if (event.type === "output") term.write(event.data!);
      if (event.type === "waiting") {
        transition(true);
        latest.current.onStatus("程序正在等待输入…");
      }
      if (event.type === "resumed") {
        transition(false);
        latest.current.onStatus("程序正在运行…");
      }
      if (event.type === "exit") finish(event.code!, event.elapsed!);
      if (event.type === "error")
        finish(null, event.elapsed || 0, event.message);
    };
    w.onerror = (e) => finish(null, 0, "运行 Worker 异常：" + e.message);
    term.attachCustomKeyEventHandler((e) => {
      if (
        e.type === "keydown" &&
        e.ctrlKey &&
        e.key.toLowerCase() === "c" &&
        term.hasSelection()
      ) {
        navigator.clipboard.writeText(term.getSelection()).catch(() => {});
        return false;
      }
      if (
        isDone &&
        e.type === "keydown" &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        (e.key.length === 1 ||
          ["Enter", "Escape", "Backspace", " "].includes(e.key)) &&
        performance.now() - exitAt > 100
      ) {
        latest.current.onClose();
        return false;
      }
      return true;
    });
    const subscription = term.onData((data) => {
      if (isDone) return;
      if (data === "\x03") {
        stop.current();
        return;
      }
      if (data === "\x04" || data === "\x1a") {
        if (line) {
          enqueueInput(input, line);
          line = "";
        }
        endInput(input);
        return;
      }
      if (data.startsWith("\x1b")) return;
      const normalized = data.replace(/\r\n/g, "\r").replace(/\n/g, "\r");
      for (const char of normalized) {
        if (char === "\r") {
          if (enqueueInput(input, line + "\n")) {
            term.write("\r\n");
            line = "";
          } else term.write("\x07");
        } else if (char === "\x7f" || char === "\b") {
          if (line) {
            const chars = Array.from(line),
              last = chars.pop()!;
            line = chars.join("");
            term.write(/[\u2e80-\uffff]/.test(last) ? "\b \b\b \b" : "\b \b");
          }
        } else if (char === "\t" || char >= " ") {
          if (new TextEncoder().encode(line + char).length < 60000) {
            line += char;
            term.write(char);
          }
        }
      }
    });
    w.postMessage({
      module: session.module,
      input,
      outputLimitKB: settings.outputLimitKB,
      name: session.name,
    });
    return () => {
      clearInterval(timer);
      observer.disconnect();
      subscription.dispose();
      w.terminate();
      term.dispose();
      terminal.current = null;
      worker.current = null;
    };
  }, [session.id]);
  const manipulate = (e: React.PointerEvent, edge: string) => {
    if (maximized || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x,
        dy = ev.clientY - start.y;
      if (edge === "move") {
        setRect({
          ...rect,
          x: Math.max(-rect.w + 180, Math.min(innerWidth - 100, rect.x + dx)),
          y: Math.max(0, Math.min(innerHeight - 45, rect.y + dy)),
        });
        return;
      }
      const next = { ...rect };
      if (edge.includes("e"))
        next.w = Math.max(360, Math.min(innerWidth - rect.x, rect.w + dx));
      if (edge.includes("s"))
        next.h = Math.max(200, Math.min(innerHeight - rect.y, rect.h + dy));
      if (edge.includes("w")) {
        next.w = Math.max(360, rect.w - dx);
        next.x = rect.x + rect.w - next.w;
      }
      if (edge.includes("n")) {
        next.h = Math.max(200, rect.h - dy);
        next.y = rect.y + rect.h - next.h;
      }
      setRect(next);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  };
  return (
    <>
      <section
        role="dialog"
        aria-label="程序运行控制台"
        className={
          "console-window " +
          settings.consoleTheme +
          (maximized ? " maximized" : "")
        }
        style={{
          left: maximized ? 0 : rect.x,
          top: maximized ? 0 : rect.y,
          width: maximized ? "100%" : rect.w,
          height: maximized ? "100%" : rect.h,
          visibility: minimized ? "hidden" : "visible",
        }}
        data-finished={finished}
        onPointerDown={() => terminal.current?.focus()}
      >
        <header
          className="console-titlebar"
          onPointerDown={(e) => manipulate(e, "move")}
          onDoubleClick={() => setMaximized(!maximized)}
        >
          <Icon name="console.ico" />
          <span>{path}</span>
          <div className="window-controls">
            <button
              aria-label="最小化控制台"
              onClick={() => setMinimized(true)}
            >
              <i className="minimize-icon" />
            </button>
            <button
              aria-label="最大化控制台"
              onClick={() => setMaximized(!maximized)}
            >
              <i className={maximized ? "restore-icon" : "maximize-icon"} />
            </button>
            <button
              aria-label="关闭控制台"
              className="window-close"
              onClick={onClose}
            >
              <i className="close-icon" />
            </button>
          </div>
        </header>
        <div className="terminal-host" ref={host} data-testid="terminal" />
        {!finished && (
          <button
            className="console-stop"
            title="停止执行 (Ctrl+C)"
            aria-label="停止执行"
            onClick={() => stop.current()}
          >
            停止
          </button>
        )}
        {!maximized &&
          ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((edge) => (
            <div
              key={edge}
              className={"resize-handle " + edge}
              onPointerDown={(e) => manipulate(e, edge)}
            />
          ))}
      </section>
      {minimized && (
        <button
          className="minimized-console"
          onClick={() => {
            setMinimized(false);
            terminal.current?.focus();
          }}
        >
          <Icon name="console.ico" />
          {path.split("\\").pop()}
        </button>
      )}
    </>
  );
}
