import { useEffect, useRef, useState, type PointerEvent } from "react";
import { shortenCompilerPaths } from "../compiler/diagnostics";
import type { Diagnostic } from "../types";
import { Icon } from "./Icon";

const panels = [
  ["compile", "编译器"],
  ["resrc", "资源"],
  ["compres", "编译日志"],
  ["debug", "调试"],
  ["search", "搜索结果"],
];

interface Props {
  selected: number;
  open: boolean;
  height: number;
  diagnostics: Diagnostic[];
  log: string;
  busy: boolean;
  status: string;
  onSelect: (index: number) => void;
  onClose: () => void;
  onCancel: () => void;
  onJump: (diagnostic: Diagnostic) => void;
  onResize: (event: PointerEvent) => void;
}

export function ReportPanel({
  selected,
  open,
  height,
  diagnostics,
  log,
  busy,
  status,
  onSelect,
  onClose,
  onCancel,
  onJump,
  onResize,
}: Props) {
  const [shortenPaths, setShortenPaths] = useState(false);
  const logView = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const view = logView.current;
    if (view) view.scrollTop = view.scrollHeight;
  }, [log, open, selected, shortenPaths]);

  return (
    <div className="report-area">
      {open && (
        <div
          className="divider horizontal"
          role="separator"
          aria-label="调整报告窗口高度"
          aria-orientation="horizontal"
          onPointerDown={onResize}
        />
      )}
      <div className="report-header">
        <div className="report-tabs" role="tablist" aria-label="报告窗口">
          {panels.map(([icon, label], i) => (
            <button
              key={label}
              id={`report-tab-${i}`}
              role="tab"
              aria-selected={selected === i && open}
              aria-controls="report-content"
              disabled={i === 1 || i === 3 || i === 4}
              onClick={() => onSelect(i)}
            >
              <Icon name={icon} />
              {label}
              {i === 0 && diagnostics.length > 0 ? ` (${diagnostics.length})` : ""}
            </button>
          ))}
        </div>
        {open && (
          <button
            className="report-close-tab"
            aria-label="关闭报告窗口"
            onClick={onClose}
          >
            <Icon name="closefl" />
            关闭
          </button>
        )}
      </div>
      {open && (
        <section
          id="report-content"
          className="report-panel"
          style={{ height }}
          role="tabpanel"
          aria-labelledby={`report-tab-${selected}`}
        >
          {selected === 2 ? (
            <div className="compile-report">
              <div className="compile-controls">
                <button disabled={!busy} onClick={onCancel} aria-label="中止编译">
                  中止
                </button>
                <progress
                  aria-label="编译进度"
                  aria-valuetext={busy ? status : "未在编译"}
                  title={busy ? status : "未在编译"}
                  {...(busy ? {} : { value: 0 })}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={shortenPaths}
                    onChange={(e) => setShortenPaths(e.target.checked)}
                  />
                  Shorten compiler paths
                </label>
              </div>
              <pre
                ref={logView}
                className="compile-log"
                data-testid="compile-log"
                tabIndex={0}
              >
                {(shortenPaths ? shortenCompilerPaths(log) : log) ||
                  "尚未编译。按 F9 编译当前文件。"}
              </pre>
            </div>
          ) : selected === 0 || selected === 1 || selected === 4 ? (
            <table className="diagnostics">
              <thead>
                <tr><th>行</th><th>列</th><th>文件</th><th>信息</th></tr>
              </thead>
              <tbody>
                {selected === 0 &&
                  diagnostics.map((d, i) => (
                    <tr
                      key={i}
                      tabIndex={0}
                      onDoubleClick={() => onJump(d)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") onJump(d);
                      }}
                      className={d.severity.includes("error") ? "error" : "warning"}
                    >
                      <td>{d.line}</td><td>{d.column}</td><td>{d.file}</td>
                      <td>[{d.severity}] {d.message}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ) : (
            <p className="panel-unavailable">GDB 调试器未集成。</p>
          )}
        </section>
      )}
    </div>
  );
}
