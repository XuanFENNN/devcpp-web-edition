import { Icon } from "./Icon";
interface Props {
  active: boolean;
  content: boolean;
  dirty: boolean;
  busy: boolean;
  running: boolean;
  hasSelection: boolean;
  hasWorkspace: boolean;
  hasFunctions: boolean;
  clipboard: boolean;
  onAction: (s: string) => void;
}
export function Toolbar(p: Props) {
  const tool = (
    icon: string,
    label: string,
    action: string,
    disabled = false,
  ) => (
    <button
      key={label}
      title={label}
      aria-label={label}
      className="tool-button"
      disabled={disabled}
      onClick={() => p.onAction(action)}
    >
      <Icon name={icon} />
    </button>
  );
  const grip = <span className="toolbar-grip" />,
    sep = <span className="tool-separator" />;
  return (
    <>
      <div className="toolbar-row">
        <div className="toolbar-group">
          {grip}
          {tool("newsrc", "新建源代码 (Ctrl+N)", "new")}
          {tool("opnproj", "打开 (Ctrl+O)", "open")}
          {tool("save", "保存 (Ctrl+S)", "save", !p.dirty)}
          {tool("saveall", "全部保存", "saveall", !p.dirty)}
          {tool("closefl", "关闭文件", "close", !p.active)}
          {tool("closeall", "全部关闭", "closeall", !p.active)}
          {sep}
          {tool("print", "打印", "", true)}
        </div>
        <div className="toolbar-group">
          {grip}
          {tool("undo", "撤销 (Ctrl+Z)", "undo", !p.content)}
          {tool("redo", "重做 (Ctrl+Y)", "redo", !p.content)}
        </div>
        <div className="toolbar-group">
          {grip}
          {tool("search", "查找 (Ctrl+F)", "find", !p.active)}
          {tool("srchrep", "替换 (Ctrl+H)", "replace", !p.active)}
          {sep}
          {tool("next", "转到函数", "goto", !p.hasFunctions)}
          {tool("goto", "转到行 (Ctrl+G)", "goto", !p.content)}
        </div>
        <div className="toolbar-group">
          {grip}
          {tool("addsrc", "添加文件", "open", !p.hasWorkspace)}
          {tool("remsrc", "删除文件", "delete", !p.hasWorkspace)}
          {sep}
          {tool("projopt", "项目属性", "", true)}
        </div>
        <div className="toolbar-group">
          {grip}
          {tool("compile", "编译 (F9)", "compile", p.busy || !p.active)}
          {tool("run", "运行 (F10)", "run", p.busy || !p.active)}
          {tool("comprun", "编译运行 (F11)", "compilerun", p.busy || !p.active)}
          {tool("rebuild", "重新编译 (F12)", "compile", p.busy || !p.active)}
          {sep}
          {tool("debug", "调试（未实现）", "", true)}
          {tool("close", "停止执行", "stop", !p.busy && !p.running)}
          {sep}
          {tool("compres", "编译日志", "panel")}
          {tool("compresx", "清空编译日志", "clearlog")}
        </div>
        <div className="compiler-select">
          <select
            title="原版配置名称；实际编译器：Clang 20 / WASI"
            aria-label="编译器配置"
            value="wasi"
            onChange={() => {}}
          >
            <option value="wasi">TDM-GCC 4.9.2 64-bit Release</option>
          </select>
        </div>
      </div>
      {p.clipboard && (
        <div className="toolbar-row clipboard-toolbar">
          {grip}
          {tool("cut", "剪切 (Ctrl+X)", "cut", !p.hasSelection)}
          {tool("copy", "复制 (Ctrl+C)", "copy", !p.hasSelection)}
          {tool("paste", "粘贴 (Ctrl+V)", "paste", !p.active)}
        </div>
      )}
    </>
  );
}
