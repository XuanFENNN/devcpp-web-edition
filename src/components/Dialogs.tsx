import { useEffect, useState } from "react";
import type { Settings } from "../types";
import { Icon } from "./Icon";
export function Dialog({
  title,
  children,
  onClose,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  className?: string;
}) {
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [onClose]);
  return (
    <div className="modal-shade">
      <section
        className={"classic-dialog " + className}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="dialog-title">
          <Icon name="devcpp.ico" />
          <span>{title}</span>
          <button aria-label="关闭对话框" onClick={onClose}>
            <i className="close-icon" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
export function SettingsDialog({
  settings,
  onSave,
  onClose,
}: {
  settings: Settings;
  onSave: (s: Settings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings),
    [tab, setTab] = useState("编译器");
  const field = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((s) => ({ ...s, [key]: value }));
  return (
    <Dialog title="选项" onClose={onClose} className="settings-dialog">
      <div className="dialog-body">
        <div className="dialog-tabs">
          {["编译器", "编辑器", "控制台", "资源限制"].map((t) => (
            <button
              key={t}
              className={tab === t ? "selected" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="settings-content">
          {tab === "编译器" && (
            <>
              <fieldset>
                <legend>当前编译器</legend>
                <p>Clang 20 / LLVM LLD · WebAssembly / WASI</p>
                <p>在浏览器本地编译与执行，源代码不会上传。</p>
                <p className="muted">
                  界面参考：Orwell Dev-C++ 5.11 / TDM-GCC 4.9.2
                </p>
              </fieldset>
              <fieldset>
                <legend>代码生成</legend>
                <label>
                  C 语言标准
                  <select
                    aria-label="C 语言标准"
                    value={draft.cStandard}
                    onChange={(e) => field("cStandard", e.target.value)}
                  >
                    {["c89", "c99", "c11", "c17"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  C++ 语言标准
                  <select
                    aria-label="C++ 语言标准"
                    value={draft.cppStandard}
                    onChange={(e) => field("cppStandard", e.target.value)}
                  >
                    {["c++98", "c++11", "c++14", "c++17", "c++20"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </fieldset>
              <p className="muted">
                支持标准 C/C++ 和 libc++。不支持 Win32 API、GDB、线程及 C++
                异常。
              </p>
            </>
          )}
          {tab === "编辑器" && (
            <fieldset>
              <legend>编辑器设置</legend>
              <label>
                字体<span>Courier New / 宋体</span>
              </label>
              <label>
                字体大小
                <input
                  type="number"
                  min={10}
                  max={32}
                  value={draft.fontSize}
                  onChange={(e) =>
                    field(
                      "fontSize",
                      Math.min(32, Math.max(10, +e.target.value)),
                    )
                  }
                />
              </label>
              <label>
                Tab 宽度
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={draft.tabSize}
                  onChange={(e) =>
                    field("tabSize", Math.min(8, Math.max(2, +e.target.value)))
                  }
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={draft.insertSpaces}
                  onChange={(e) => field("insertSpaces", e.target.checked)}
                />
                使用空格代替 Tab
              </label>
              <p>查找 Ctrl+F　替换 Ctrl+H　跳转行 Ctrl+G</p>
              <p>放大 Ctrl+加号　缩小 Ctrl+减号</p>
            </fieldset>
          )}
          {tab === "控制台" && (
            <>
              <fieldset>
                <legend>Windows 控制台外观</legend>
                <label>
                  窗口主题
                  <select
                    value={draft.consoleTheme}
                    onChange={(e) =>
                      field(
                        "consoleTheme",
                        e.target.value as Settings["consoleTheme"],
                      )
                    }
                  >
                    <option value="win10">Windows 10</option>
                    <option value="win11">Windows 11</option>
                  </select>
                </label>
              </fieldset>
              <fieldset>
                <legend>标题中的模拟路径</legend>
                <label>
                  虚拟用户名
                  <input
                    maxLength={30}
                    value={draft.username}
                    onChange={(e) =>
                      field(
                        "username",
                        e.target.value.replace(/[\\/:*?"<>|]/g, ""),
                      )
                    }
                  />
                </label>
                <label>
                  虚拟目录
                  <input
                    maxLength={120}
                    value={draft.directory}
                    onChange={(e) => field("directory", e.target.value)}
                  />
                </label>
                <p className="muted">此路径仅用于窗口标题，不访问本机目录。</p>
              </fieldset>
              <p>Ctrl+C 停止　Ctrl+D / Ctrl+Z 结束输入 (EOF)</p>
            </>
          )}
          {tab === "资源限制" && (
            <fieldset>
              <legend>Worker 资源限制</legend>
              <label>
                执行时间（秒）
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={draft.runLimitSeconds}
                  onChange={(e) =>
                    field(
                      "runLimitSeconds",
                      Math.min(300, Math.max(1, +e.target.value)),
                    )
                  }
                />
              </label>
              <p className="muted">等待交互输入的时间不计入执行限制。</p>
              <label>
                编译超时（秒）
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={draft.compileLimitSeconds}
                  onChange={(e) =>
                    field(
                      "compileLimitSeconds",
                      Math.min(300, Math.max(10, +e.target.value)),
                    )
                  }
                />
              </label>
              <label>
                输出限制（KB）
                <input
                  type="number"
                  min={16}
                  max={8192}
                  value={draft.outputLimitKB}
                  onChange={(e) =>
                    field(
                      "outputLimitKB",
                      Math.min(8192, Math.max(16, +e.target.value)),
                    )
                  }
                />
              </label>
              <p>运行内存上限：128 MB</p>
              <p>源文件总量上限：5 MB；输入队列：64 KB</p>
            </fieldset>
          )}
        </div>
        <div className="dialog-buttons">
          <button autoFocus onClick={() => onSave(draft)}>
            确定
          </button>
          <button onClick={onClose}>取消</button>
        </div>
      </div>
    </Dialog>
  );
}
export function TextDialog({
  title,
  label,
  initial = "",
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  initial?: string;
  onSubmit: (s: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        className="dialog-body"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(text);
        }}
      >
        <label className="text-dialog-label">
          {label}
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        </label>
        <div className="dialog-buttons">
          <button type="submit">确定</button>
          <button type="button" onClick={onClose}>
            取消
          </button>
        </div>
      </form>
    </Dialog>
  );
}
