import { useCallback, useEffect, useRef, useState } from "react";
import { CodeEditor, type EditorHandle } from "./components/CodeEditor";
import { ConsoleWindow, type RunSession } from "./components/ConsoleWindow";
import { Menubar, type Menu } from "./components/Menubar";
import { Dialog, SettingsDialog, TextDialog } from "./components/Dialogs";
import { Icon } from "./components/Icon";
import { Toolbar } from "./components/Toolbar";
import { ReportPanel } from "./components/ReportPanel";
import { CompilerClient } from "./compiler/client";
import {
  artifactKey,
  parseDiagnostics,
  validFileName,
} from "./compiler/diagnostics";
import {
  loadWorkspace,
  saveWorkspace,
  loadSettings,
  storeSettings,
} from "./storage/workspace";
import { examples } from "./examples";
import type { Diagnostic, Settings, SourceFile } from "./types";
type Modal =
  | { type: "settings" }
  | { type: "about" }
  | { type: "message"; text: string; confirm?: () => void }
  | {
      type: "text";
      title: string;
      label: string;
      initial?: string;
      submit: (s: string) => void;
    }
  | null;
export function App() {
  const [files, setFiles] = useState<SourceFile[]>([]),
    [activeId, setActiveId] = useState(""),
    [openIds, setOpenIds] = useState<string[]>([]),
    [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>(loadSettings),
    [modal, setModal] = useState<Modal>(null),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]),
    [log, setLog] = useState(""),
    [panel, setPanel] = useState(0),
    [panelOpen, setPanelOpen] = useState(false),
    [panelHeight, setPanelHeight] = useState(155);
  const [sidebar, setSidebar] = useState(true),
    [sideWidth, setSideWidth] = useState(160),
    [sideTab, setSideTab] = useState(0),
    [treeOpen, setTreeOpen] = useState(true),
    [statusVisible, setStatusVisible] = useState(true);
  const [clipboardToolbar, setClipboardToolbar] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, col: 1, selection: 0 }),
    [overwrite, setOverwrite] = useState(false),
    [session, setSession] = useState<RunSession | null>(null),
    [running, setRunning] = useState(false);
  const [context, setContext] = useState<{
      x: number;
      y: number;
      id: string;
    } | null>(null),
    [restored, setRestored] = useState(false),
    [minimized, setMinimized] = useState(false);
  const editor = useRef<EditorHandle | null>(null),
    input = useRef<HTMLInputElement>(null),
    compiler = useRef(new CompilerClient());
  const artifact = useRef<{ key: string; module: WebAssembly.Module } | null>(
      null,
    ),
    loadedRef = useRef(false),
    saving = useRef<Promise<void>>(Promise.resolve());
  const active = files.find((f) => f.id === activeId),
    state = useRef({ files, activeId, settings, busy, session });
  state.current = { files, activeId, settings, busy, session };
  const message = useCallback(
    (text: string) => setModal({ type: "message", text }),
    [],
  );
  useEffect(() => {
    loadWorkspace()
      .then((ws) => {
        setFiles(ws.files);
        setOpenIds(ws.files.map((f) => f.id));
        setActiveId(
          ws.files.some((f) => f.id === ws.activeId)
            ? ws.activeId
            : ws.files[0].id,
        );
        setLoaded(true);
        loadedRef.current = true;
      })
      .catch(() => {
        const f = {
          id: crypto.randomUUID(),
          name: "未命名1.cpp",
          content: "",
          savedContent: "",
        };
        setFiles([f]);
        setOpenIds([f.id]);
        setActiveId(f.id);
        setLoaded(true);
        loadedRef.current = true;
        setStatus("IndexedDB 不可用，当前会话无法自动恢复。");
      });
    return () => compiler.current.cancel();
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      saving.current = saving.current
        .catch(() => {})
        .then(() => saveWorkspace({ files, activeId }))
        .catch(() => setStatus("自动保存失败，请使用 Ctrl+S 导出文件。"));
    }, 350);
    return () => clearTimeout(timer);
  }, [files, activeId, loaded]);
  useEffect(() => {
    document.title =
      (active?.name.replace(/\.cpp$/, "") || "") + " - Dev-C++ 5.11";
  }, [active?.name]);
  useEffect(() => {
    storeSettings(settings);
  }, [settings]);
  useEffect(() => {
    const hide = () => setContext(null);
    window.addEventListener("pointerdown", hide);
    return () => window.removeEventListener("pointerdown", hide);
  }, []);
  const selectFile = (id: string) => {
    setActiveId(id);
    setOpenIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
  };
  const newFile = (example?: { name: string; content: string }) => {
    const current = state.current.files;
    let n = 1;
    while (current.some((f) => f.name === "未命名" + n + ".cpp")) n++;
    let name = example?.name || "未命名" + n + ".cpp";
    if (current.some((f) => f.name === name)) {
      const ext = name.slice(name.lastIndexOf(".")),
        base = name.slice(0, name.lastIndexOf("."));
      let k = 2;
      while (current.some((f) => f.name === base + k + ext)) k++;
      name = base + k + ext;
    }
    const f = {
      id: crypto.randomUUID(),
      name,
      content: example?.content || "",
      savedContent: example?.content || "",
    };
    setFiles((fs) => [...fs, f]);
    setActiveId(f.id);
    setOpenIds((ids) => [...ids, f.id]);
  };
  const updateFile = useCallback((id: string, content: string) => {
    setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, content } : f)));
  }, []);
  const download = (file: SourceFile, name = file.name) => {
    const url = URL.createObjectURL(
      new Blob([file.content], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFiles((fs) =>
      fs.map((f) =>
        f.id === file.id ? { ...f, name, savedContent: file.content } : f,
      ),
    );
    setStatus("已保存 " + name);
  };
  const rename = (id: string, saveAs = false) => {
    const file = state.current.files.find((f) => f.id === id);
    if (!file) return;
    setModal({
      type: "text",
      title: saveAs ? "另存为" : "重命名文件",
      label: "文件名：",
      initial: file.name,
      submit: (name) => {
        name = name.trim();
        if (!validFileName(name)) {
          message("文件名无效。请使用相对路径和有效的文件名。");
          return;
        }
        if (state.current.files.some((f) => f.id !== id && f.name === name)) {
          message("已存在同名文件。");
          return;
        }
        setModal(null);
        if (saveAs) download(file, name);
        else
          setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, name } : f)));
      },
    });
  };
  const closeFile = (id: string, remove = false) => {
    const perform = () => {
      setOpenIds((ids) => {
        const next = ids.filter((i) => i !== id);
        if (state.current.activeId === id)
          setActiveId(next[next.length - 1] || "");
        return next;
      });
      if (remove) setFiles((fs) => fs.filter((f) => f.id !== id));
      setModal(null);
    };
    const file = state.current.files.find((f) => f.id === id);
    if (remove || (file && file.content !== file.savedContent))
      setModal({
        type: "message",
        text: remove
          ? `从工作区删除 ${file?.name}？`
          : `${file?.name} 尚未导出保存。关闭标签后仍可从左侧重新打开。`,
        confirm: perform,
      });
    else perform();
  };
  const closeConsole = useCallback(() => {
    setSession(null);
    setRunning(false);
    setTimeout(() => editor.current?.editor.focus(), 0);
  }, []);
  const startRun = (module: WebAssembly.Module, file: SourceFile) => {
    if (!crossOriginIsolated || typeof SharedArrayBuffer === "undefined") {
      message(
        "当前静态服务器未启用跨源隔离。请设置 COOP: same-origin 和 COEP: require-corp 后刷新，才能使用实时交互输入。",
      );
      return;
    }
    setSession({ id: crypto.randomUUID(), module, name: file.name });
    setRunning(true);
    setStatus("程序正在运行…");
  };
  const compile = async (andRun = false) => {
    const current = state.current;
    if (current.busy) return;
    const file = current.files.find((f) => f.id === current.activeId);
    if (!file) return;
    if (/\.(h|hpp)$/i.test(file.name)) {
      message("请选择包含 main 函数的 C/C++ 源文件进行编译。");
      return;
    }
    closeConsole();
    setBusy(true);
    setDiagnostics([]);
    setPanelOpen(true);
    setPanel(2);
    const standard = file.name.endsWith(".c")
      ? current.settings.cStandard
      : current.settings.cppStandard;
    const initial = `编译器: Clang 20 / LLVM LLD (WebAssembly)\n文件: ${file.name}\n语言标准: ${standard}\n\n`;
    setLog(initial);
    setStatus("正在加载浏览器内编译器…");
    try {
      const result = await compiler.current.compile(
        {
          fileName: file.name,
          source: file.content,
          files: Object.fromEntries(
            current.files.map((f) => [f.name, f.content]),
          ),
          standard,
        },
        setStatus,
        current.settings.compileLimitSeconds,
      );
      const ds = parseDiagnostics(result.output);
      setDiagnostics(ds);
      const errors = ds.filter((d) => d.severity.includes("error")).length,
        warnings = ds.filter((d) => d.severity === "warning").length;
      const summary = [
        "编译结果...",
        "--------",
        `- 编译${result.module ? "成功" : "失败"}`,
        `- 错误: ${errors}${!result.module && !errors ? "（见链接器日志）" : ""}`,
        `- 警告: ${warnings}`,
        ...(result.module
          ? [
              "- 输出文件名: /workspace/program.wasm",
              `- 输出大小: ${(result.binarySize! / 1024).toFixed(3)} KiB`,
            ]
          : []),
        `- 编译时间: ${result.elapsed.toFixed(3)} 秒`,
        "",
      ].join("\n");
      setLog(initial + result.output + "\n" + summary);
      setStatus(
        result.module
          ? `编译成功 (${result.elapsed.toFixed(3)} 秒)`
          : "编译失败",
      );
      if (result.module) {
        const key = artifactKey(file, current.files, current.settings);
        artifact.current = { key, module: result.module };
        if (andRun) {
          const latest = state.current;
          const now = latest.files.find((f) => f.id === file.id);
          if (now && artifactKey(now, latest.files, latest.settings) === key)
            startRun(result.module, file);
          else message("编译期间文件已修改。请重新编译最新内容。");
        }
      } else setPanel(ds.length ? 0 : 2);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      setLog(initial + text + "\n");
      setStatus(text);
    } finally {
      setBusy(false);
    }
  };
  const run = () => {
    const current = state.current,
      file = current.files.find((f) => f.id === current.activeId);
    if (!file) return;
    if (
      !artifact.current ||
      artifact.current.key !==
        artifactKey(file, current.files, current.settings)
    ) {
      message(
        "当前文件尚未编译，或源文件及编译配置已改变。请先编译 (F9)，或编译并运行 (F11 / Ctrl+Enter)。",
      );
      return;
    }
    startRun(artifact.current.module, file);
  };
  const jump = (d: Diagnostic) => {
    const file = files.find((f) => f.name === d.file);
    if (!file) return;
    selectFile(file.id);
    setTimeout(() => {
      editor.current?.editor.setPosition({
        lineNumber: d.line,
        column: d.column,
      });
      editor.current?.editor.revealLineInCenter(d.line);
      editor.current?.editor.focus();
    }, 30);
  };
  const editorAction = (id: string) => {
    editor.current?.editor.focus();
    editor.current?.editor.trigger("menu", id, null);
  };
  const clipboard = async (type: string) => {
    const ed = editor.current?.editor,
      selection = ed?.getSelection();
    if (!ed || !selection) return;
    try {
      if (type === "paste") {
        const text = await navigator.clipboard.readText();
        ed.executeEdits("paste", [
          { range: selection, text, forceMoveMarkers: true },
        ]);
      } else {
        const text = ed.getModel()?.getValueInRange(selection) || "";
        await navigator.clipboard.writeText(text);
        if (type === "cut")
          ed.executeEdits("cut", [
            { range: selection, text: "", forceMoveMarkers: true },
          ]);
      }
      ed.focus();
    } catch {
      message(
        "浏览器未授予剪贴板访问。请在编辑区使用 Ctrl+C、Ctrl+X 或 Ctrl+V。",
      );
    }
  };
  const actions = useRef<(action: string) => void>(() => {});
  actions.current = (action) => {
    if (action.startsWith("example:")) {
      newFile(examples[action.slice(8)]);
      return;
    }
    if (action.startsWith("file:")) {
      selectFile(action.slice(5));
      return;
    }
    switch (action) {
      case "new":
        newFile();
        break;
      case "open":
        input.current?.click();
        break;
      case "save":
        if (active) download(active);
        break;
      case "saveas":
        if (active) rename(active.id, true);
        break;
      case "saveall":
        files.forEach((f) => download(f));
        break;
      case "close":
        if (active) closeFile(active.id);
        break;
      case "closeall":
        setOpenIds([]);
        setActiveId("");
        break;
      case "rename":
        if (active) rename(active.id);
        break;
      case "delete":
        if (active) closeFile(active.id, true);
        break;
      case "undo":
        editorAction("undo");
        break;
      case "redo":
        editorAction("redo");
        break;
      case "cut":
      case "copy":
      case "paste":
        void clipboard(action);
        break;
      case "selectall":
        editorAction("editor.action.selectAll");
        break;
      case "find":
        editorAction("actions.find");
        break;
      case "replace":
        editorAction("editor.action.startFindReplaceAction");
        break;
      case "findnext":
        editorAction("editor.action.nextMatchFindAction");
        break;
      case "goto":
        setModal({
          type: "text",
          title: "转到行",
          label: "行号：",
          initial: String(cursor.line),
          submit: (s) => {
            setModal(null);
            editor.current?.editor.setPosition({
              lineNumber: Math.max(1, Number(s) || 1),
              column: 1,
            });
            editor.current?.editor.revealLineInCenter(
              Math.max(1, Number(s) || 1),
            );
            editor.current?.editor.focus();
          },
        });
        break;
      case "comment":
        editorAction("editor.action.commentLine");
        break;
      case "sidebar":
        setSidebar(!sidebar);
        break;
      case "panel":
        setPanelOpen(!panelOpen);
        break;
      case "statusbar":
        setStatusVisible(!statusVisible);
        break;
      case "compile":
        void compile();
        break;
      case "run":
        run();
        break;
      case "compilerun":
        void compile(true);
        break;
      case "stop":
        if (busy) compiler.current.cancel();
        else closeConsole();
        break;
      case "clipboardToolbar":
        setClipboardToolbar((v) => !v);
        break;
      case "clearlog":
        setLog("");
        setDiagnostics([]);
        break;
      case "settings":
        setModal({ type: "settings" });
        break;
      case "about":
        setModal({ type: "about" });
        break;
      case "zoomIn":
        setSettings((s) => ({ ...s, fontSize: Math.min(32, s.fontSize + 1) }));
        break;
      case "zoomOut":
        setSettings((s) => ({ ...s, fontSize: Math.max(10, s.fontSize - 1) }));
        break;
      case "nextfile":
      case "prevfile": {
        const i = openIds.indexOf(activeId);
        setActiveId(
          openIds[
            (i + (action === "nextfile" ? 1 : -1) + openIds.length) %
              openIds.length
          ] || "",
        );
        break;
      }
      case "fullscreen":
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => {});
        break;
    }
  };
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest(".console-window")) return;
      if (e.key === "Escape") {
        setContext(null);
        return;
      }
      if ((e.target as HTMLElement)?.closest(".classic-dialog")) return;
      const ctrl = e.ctrlKey || e.metaKey;
      let action = "";
      if (ctrl) {
        const k = e.key.toLowerCase();
        if (k === "n") action = "new";
        if (k === "o") action = "open";
        if (k === "s") action = e.shiftKey ? "saveas" : "save";
        if (k === "g") action = "goto";
        if (k === "enter") action = "compilerun";
        if (k === "=" || k === "+") action = "zoomIn";
        if (k === "-") action = "zoomOut";
        if (k === "tab") action = e.shiftKey ? "prevfile" : "nextfile";
      }
      if (e.key === "F9") action = "compile";
      if (e.key === "F10") action = "run";
      if (e.key === "F11") action = "compilerun";
      if (e.key === "F12") action = ctrl ? "fullscreen" : "compile";
      if (e.key === "F2") action = "rename";
      if (e.key === "Insert") setOverwrite((v) => !v);
      if (action) {
        e.preventDefault();
        actions.current(action);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  const sep = { separator: true };
  const menus: Menu[] = [
    {
      label: "文件[F]",
      items: [
        {
          label: "新建(N)",
          children: [
            {
              label: "源代码",
              icon: "newsrc",
              shortcut: "Ctrl+N",
              action: "new",
            },
            { label: "项目…", icon: "newproj", disabled: true },
          ],
        },
        {
          label: "打开(O)…",
          icon: "opnproj",
          shortcut: "Ctrl+O",
          action: "open",
        },
        {
          label: "打开示例",
          children: Object.keys(examples).map((k) => ({
            label: k,
            action: "example:" + k,
          })),
        },
        sep,
        {
          label: "保存(S)",
          icon: "save",
          shortcut: "Ctrl+S",
          action: "save",
          disabled: !active,
        },
        {
          label: "另存为(A)…",
          icon: "saveas",
          shortcut: "Ctrl+Shift+S",
          action: "saveas",
          disabled: !active,
        },
        {
          label: "全部保存",
          icon: "saveall",
          action: "saveall",
          disabled: !files.length,
        },
        sep,
        {
          label: "关闭(C)",
          icon: "closefl",
          action: "close",
          disabled: !active,
        },
        { label: "全部关闭", icon: "closeall", action: "closeall" },
        sep,
        { label: "打印(P)…", icon: "print", disabled: true },
        { label: "退出(X)", disabled: true },
      ],
    },
    {
      label: "编辑[E]",
      items: [
        { label: "撤销(U)", icon: "undo", shortcut: "Ctrl+Z", action: "undo" },
        { label: "重做(R)", icon: "redo", shortcut: "Ctrl+Y", action: "redo" },
        sep,
        { label: "剪切(T)", icon: "cut", shortcut: "Ctrl+X", action: "cut" },
        { label: "复制(C)", icon: "copy", shortcut: "Ctrl+C", action: "copy" },
        {
          label: "粘贴(P)",
          icon: "paste",
          shortcut: "Ctrl+V",
          action: "paste",
        },
        sep,
        { label: "全选(A)", shortcut: "Ctrl+A", action: "selectall" },
        { label: "注释 / 取消注释", shortcut: "Ctrl+/", action: "comment" },
      ],
    },
    {
      label: "搜索[S]",
      items: [
        {
          label: "查找(F)…",
          icon: "search",
          shortcut: "Ctrl+F",
          action: "find",
        },
        { label: "查找下一个(N)", shortcut: "F3", action: "findnext" },
        {
          label: "替换(R)…",
          icon: "srchrep",
          shortcut: "Ctrl+H",
          action: "replace",
        },
        sep,
        {
          label: "转到行(G)…",
          icon: "goto",
          shortcut: "Ctrl+G",
          action: "goto",
        },
        { label: "在文件中查找…", disabled: true },
      ],
    },
    {
      label: "视图[V]",
      items: [
        { label: "项目管理器(P)", checked: sidebar, action: "sidebar" },
        { label: "报告窗口(R)", checked: panelOpen, action: "panel" },
        { label: "状态栏(S)", checked: statusVisible, action: "statusbar" },
        sep,
        {
          label: "工具栏",
          children: [
            { label: "主工具栏", checked: true, disabled: true },
            {
              label: "剪切、复制和粘贴",
              checked: clipboardToolbar,
              action: "clipboardToolbar",
            },
            { label: "编译和运行", checked: true, disabled: true },
          ],
        },
        { label: "放大字体", shortcut: "Ctrl++", action: "zoomIn" },
        { label: "缩小字体", shortcut: "Ctrl+-", action: "zoomOut" },
      ],
    },
    {
      label: "项目[P]",
      items: [
        { label: "新建文件", icon: "newsrc", action: "new" },
        { label: "添加文件…", icon: "addsrc", action: "open" },
        {
          label: "重命名文件",
          shortcut: "F2",
          action: "rename",
          disabled: !active,
        },
        {
          label: "删除文件",
          icon: "remsrc",
          action: "delete",
          disabled: !active,
        },
        sep,
        { label: "项目属性…", icon: "projopt", disabled: true },
        { label: "编辑 Makefile", disabled: true },
      ],
    },
    {
      label: "运行[R]",
      items: [
        {
          label: "编译(C)",
          icon: "compile",
          shortcut: "F9",
          action: "compile",
          disabled: busy || !active,
        },
        {
          label: "运行(R)",
          icon: "run",
          shortcut: "F10",
          action: "run",
          disabled: busy || !active,
        },
        {
          label: "编译运行",
          icon: "comprun",
          shortcut: "F11",
          action: "compilerun",
          disabled: busy || !active,
        },
        {
          label: "重新编译",
          icon: "rebuild",
          shortcut: "F12",
          action: "compile",
          disabled: busy || !active,
        },
        sep,
        {
          label: "停止执行",
          icon: "compresx",
          action: "stop",
          disabled: !busy && !running,
        },
        sep,
        { label: "调试", icon: "debug", shortcut: "F5", disabled: true },
        { label: "运行到光标处", disabled: true },
        { label: "添加 / 删除断点", disabled: true },
      ],
    },
    {
      label: "工具[T]",
      items: [
        { label: "编译选项(C)…", icon: "compopt", action: "settings" },
        { label: "环境选项(E)…", icon: "envopt", action: "settings" },
        { label: "编辑器选项(E)…", icon: "tools", action: "settings" },
        sep,
        { label: "配置工具…", disabled: true },
        { label: "软件包管理器", icon: "packman", disabled: true },
      ],
    },
    {
      label: "AStyle",
      items: [
        { label: "格式化当前文件", disabled: true },
        { label: "格式化选项…", disabled: true },
      ],
    },
    {
      label: "窗口[W]",
      items: [
        {
          label: "全屏模式",
          icon: "screen",
          shortcut: "Ctrl+F12",
          action: "fullscreen",
        },
        {
          label: "下一个",
          icon: "next",
          shortcut: "Ctrl+Tab",
          action: "nextfile",
          disabled: openIds.length < 2,
        },
        {
          label: "上一个",
          icon: "prev",
          shortcut: "Ctrl+Shift+Tab",
          action: "prevfile",
          disabled: openIds.length < 2,
        },
        sep,
        ...files
          .filter((f) => openIds.includes(f.id))
          .map((f) => ({
            label: f.name,
            action: "file:" + f.id,
            checked: f.id === activeId,
          })),
      ],
    },
    {
      label: "帮助[H]",
      items: [
        { label: "关于 Dev-C++ Web Edition…", icon: "about", action: "about" },
        {
          label: "打开示例",
          children: Object.keys(examples).map((k) => ({
            label: k,
            action: "example:" + k,
          })),
        },
      ],
    },
  ];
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
      onClick={() => actions.current(action)}
    >
      <Icon name={icon} />
    </button>
  );
  const dragDivider = (event: React.PointerEvent, type: "side" | "bottom") => {
    event.preventDefault();
    const startX = event.clientX,
      startY = event.clientY;
    const move = (e: PointerEvent) => {
      if (type === "side")
        setSideWidth(
          Math.max(
            100,
            Math.min(innerWidth * 0.4, sideWidth + e.clientX - startX),
          ),
        );
      else {
        setPanelOpen(true);
        setPanelHeight(
          Math.max(
            70,
            Math.min(
              innerHeight * 0.6,
              panelHeight + startY - e.clientY,
            ),
          ),
        );
      }
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  };
  const functions =
    active?.content.split("\n").flatMap((line, index) => {
      const match = line.match(
        /^\s*(?:[\w:*&<>]+\s+)+([\w:]+)\s*\([^;]*\)\s*$/,
      );
      return match ? [{ name: match[1] + "()", line: index + 1 }] : [];
    }) || [];
  return (
    <>
      <main
        className={
          "ide-window" +
          (restored ? " restored" : "") +
          (minimized ? " ide-minimized" : "")
        }
      >
        <header
          className="ide-titlebar"
          onDoubleClick={() => setRestored((v) => !v)}
        >
          <Icon name="devcpp.ico" />
          <span>{active?.name.replace(/\.cpp$/, "") || ""} - Dev-C++ 5.11</span>
          <div className="window-controls">
            <button
              aria-label="最小化模拟 IDE 窗口"
              onClick={() => setMinimized(true)}
            >
              <i className="minimize-icon" />
            </button>
            <button
              aria-label="还原模拟 IDE 窗口"
              onClick={() => setRestored((v) => !v)}
            >
              <i className={restored ? "maximize-icon" : "restore-icon"} />
            </button>
            <button
              className="window-close"
              aria-label="关闭模拟 IDE 窗口"
              onClick={() =>
                message(
                  "这是浏览器内的 Dev-C++ 窗口。请关闭浏览器标签页退出；工作区会自动保存在本浏览器中。",
                )
              }
            >
              <i className="close-icon" />
            </button>
          </div>
        </header>
        <Menubar menus={menus} onAction={(a) => actions.current(a)} />
        <Toolbar
          active={!!active}
          content={!!active?.content}
          dirty={files.some((f) => f.content !== f.savedContent)}
          busy={busy}
          running={running}
          hasSelection={!!cursor.selection}
          hasWorkspace={files.length > 1 || files.some((f) => !!f.content)}
          hasFunctions={!!functions.length}
          clipboard={clipboardToolbar}
          onAction={(a) => actions.current(a)}
        />
        <div className="toolbar-row secondary-toolbar">
          <span className="toolbar-grip" />
          {tool("insert", "显示项目管理器", "sidebar")}
          {tool("addbook", "转到行", "goto", !active)}
          {tool("gobook", "查找下一个", "findnext", !active)}
          <span className="tool-separator" />
          <select
            aria-label="作用域"
            className="scope-select"
            defaultValue="globals"
          >
            <option value="globals">(globals)</option>
          </select>
          <select
            aria-label="函数列表"
            className="function-select"
            value=""
            onChange={(e) => {
              const line = +e.target.value;
              editor.current?.editor.setPosition({
                lineNumber: line,
                column: 1,
              });
              editor.current?.editor.revealLineInCenter(line);
              editor.current?.editor.focus();
            }}
          >
            <option value="" />
            {functions.map((f) => (
              <option key={f.line} value={f.line}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="workspace">
          {sidebar && (
            <>
              <aside className="sidebar" style={{ width: sideWidth }}>
                <div className="side-tabs">
                  <button
                    className={!sideTab ? "selected" : ""}
                    onClick={() => setSideTab(0)}
                  >
                    项目管理
                  </button>
                  <button
                    className={sideTab ? "selected" : ""}
                    onClick={() => setSideTab(1)}
                  >
                    查看类
                  </button>
                  <button
                    className="side-arrow"
                    aria-label="关闭项目管理器"
                    onClick={() => setSidebar(false)}
                  >
                    ‹
                  </button>
                  <button
                    className="side-arrow"
                    aria-label="切换侧栏标签"
                    onClick={() => setSideTab((t) => 1 - t)}
                  >
                    ›
                  </button>
                </div>
                <div className="tree-area">
                  {sideTab === 0 ? (
                    <>
                      {(files.length > 1 || files.some((f) => f.content)) && (
                        <>
                          <button
                            className="tree-root"
                            onClick={() => setTreeOpen((v) => !v)}
                          >
                            <span className="tree-expander">
                              {treeOpen ? "−" : "+"}
                            </span>
                            <Icon name="newproj" />
                            工作区
                          </button>
                          {treeOpen &&
                            files.map((f) => (
                              <button
                                key={f.id}
                                className={
                                  "tree-file" +
                                  (f.id === activeId ? " selected" : "")
                                }
                                onClick={() => selectFile(f.id)}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  selectFile(f.id);
                                  setContext({
                                    x: e.clientX,
                                    y: e.clientY,
                                    id: f.id,
                                  });
                                }}
                              >
                                <Icon name="newsrc" />
                                <span>{f.name}</span>
                              </button>
                            ))}
                        </>
                      )}
                    </>
                  ) : (
                    functions.map((f) => (
                      <button
                        className="class-function"
                        key={f.line}
                        onClick={() => {
                          editor.current?.editor.setPosition({
                            lineNumber: f.line,
                            column: 1,
                          });
                          editor.current?.editor.revealLineInCenter(f.line);
                        }}
                      >
                        <Icon name="newsrc" />
                        {f.name}
                      </button>
                    ))
                  )}
                </div>
              </aside>
              <div
                className="divider vertical"
                role="separator"
                aria-label="调整项目面板宽度"
                onPointerDown={(e) => dragDivider(e, "side")}
              />
            </>
          )}
          <div className="editor-area">
            <div className="file-tabs" role="tablist" aria-label="打开的文件">
              {files
                .filter((f) => openIds.includes(f.id))
                .map((f) => (
                  <div
                    key={f.id}
                    className={
                      "file-tab" + (activeId === f.id ? " active" : "")
                    }
                  >
                    <button
                      role="tab"
                      aria-selected={activeId === f.id}
                      onClick={() => selectFile(f.id)}
                    >
                      {f.content !== f.savedContent ? "* " : ""}
                      {f.name.replace(/\.cpp$/, "")}
                    </button>
                    <button
                      className="tab-close"
                      aria-label={"关闭 " + f.name}
                      onClick={() => closeFile(f.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
            </div>
            <CodeEditor
              files={files}
              activeId={activeId}
              settings={settings}
              overwrite={overwrite}
              diagnostics={diagnostics}
              onChange={updateFile}
              onCursor={(line, col, selection) =>
                setCursor({ line, col, selection })
              }
              onReady={(h) => {
                editor.current = h;
              }}
            />
            {!loaded && <div className="editor-loading">正在恢复工作区…</div>}
          </div>
        </div>
        <ReportPanel
          selected={panel}
          open={panelOpen}
          height={panelHeight}
          diagnostics={diagnostics}
          log={log}
          busy={busy}
          status={status}
          onSelect={(index) => {
            setPanel(index);
            setPanelOpen(true);
          }}
          onClose={() => setPanelOpen(false)}
          onCancel={() => compiler.current.cancel()}
          onJump={jump}
          onResize={(event) => dragDivider(event, "bottom")}
        />
        {statusVisible && (
          <footer className="statusbar">
            <span>行:　{cursor.line}</span>
            <span>列:　{cursor.col}</span>
            <span>已选择:　{cursor.selection}</span>
            <span>
              总行数:　{active?.content ? active.content.split("\n").length : 0}
            </span>
            <span>长度:　{active?.content.length || 0}</span>
            <span>{overwrite ? "覆盖" : "插入"}</span>
            <span className="status-message" title={status}>
              {status}
            </span>
            <span>UTF-8</span>
            <span>{active?.name.endsWith(".c") ? "C" : "C++"}</span>
          </footer>
        )}
      </main>
      {minimized && (
        <button className="restore-ide" onClick={() => setMinimized(false)}>
          <Icon name="devcpp.ico" />
          Dev-C++ 5.11
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept=".c,.cpp,.cc,.cxx,.h,.hpp,.txt"
        multiple
        hidden
        onChange={async (e) => {
          const selected = Array.from(e.target.files || []);
          for (const item of selected) {
            if (item.size > 1024 * 1024) {
              message("单个源文件不能超过 1 MB。");
              continue;
            }
            const text = await item.text();
            newFile({ name: item.name, content: text });
          }
          e.target.value = "";
        }}
      />
      {session && (
        <ConsoleWindow
          key={session.id}
          session={session}
          settings={settings}
          onClose={closeConsole}
          onStatus={setStatus}
          onFinish={() => setRunning(false)}
        />
      )}
      {context && (
        <div
          className="file-context"
          style={{
            left: Math.min(context.x, innerWidth - 180),
            top: Math.min(context.y, innerHeight - 100),
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              rename(context.id);
              setContext(null);
            }}
          >
            重命名　F2
          </button>
          <button
            onClick={() => {
              closeFile(context.id);
              setContext(null);
            }}
          >
            关闭标签
          </button>
          <button
            onClick={() => {
              closeFile(context.id, true);
              setContext(null);
            }}
          >
            从工作区删除
          </button>
        </div>
      )}
      {modal?.type === "settings" && (
        <SettingsDialog
          settings={settings}
          onSave={(s) => {
            setSettings(s);
            setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "text" && (
        <TextDialog
          title={modal.title}
          label={modal.label}
          initial={modal.initial}
          onSubmit={modal.submit}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "message" && (
        <Dialog title="Dev-C++" onClose={() => setModal(null)}>
          <div className="dialog-body message-body">
            <p>{modal.text}</p>
            <div className="dialog-buttons">
              <button
                autoFocus
                onClick={() => {
                  if (modal.confirm) modal.confirm();
                  else setModal(null);
                }}
              >
                确定
              </button>
              {modal.confirm && (
                <button onClick={() => setModal(null)}>取消</button>
              )}
            </div>
          </div>
        </Dialog>
      )}
      {modal?.type === "about" && (
        <Dialog title="关于 Dev-C++ Web Edition" onClose={() => setModal(null)}>
          <div className="dialog-body about-body">
            <div className="about-heading">
              <Icon name="devcpp.ico" />
              <div>
                <strong>Dev-C++ Web Edition</strong>
                <p>Orwell Dev-C++ 5.11 界面复刻</p>
              </div>
            </div>
            <p>React · Monaco Editor · xterm.js</p>
            <p>Clang 20 / LLVM LLD · WASI libc / libc++</p>
            <p>纯前端编译与交互运行，源代码保留在本机浏览器。</p>
            <p>F9 编译　F10 运行　F11 / Ctrl+Enter 编译运行</p>
            <p>Windows 原生 API、GDB、线程和 C++ 异常不在兼容范围。</p>
            <p className="muted">
              原版图标来自 Orwell Dev-C++ 5.11，GPL-2.0。
              <br />
              第三方许可证参见项目 licenses 目录。
            </p>
            <div className="dialog-buttons">
              <button autoFocus onClick={() => setModal(null)}>
                确定
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
