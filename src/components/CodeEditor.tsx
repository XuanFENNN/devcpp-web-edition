import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/editor/editor.api.js";
import "monaco-editor/editor/browser/coreCommands.js";
import "monaco-editor/editor/contrib/tokenization/browser/tokenization.js";
import "monaco-editor/editor/contrib/find/browser/findController.js";
import "monaco-editor/editor/contrib/folding/browser/folding.js";
import "monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js";
import "monaco-editor/editor/contrib/clipboard/browser/clipboard.js";
import "monaco-editor/editor/contrib/comment/browser/comment.js";
import "monaco-editor/editor/contrib/contextmenu/browser/contextmenu.js";
import "monaco-editor/editor/contrib/hover/browser/hoverContribution.js";
import "monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js";
import "monaco-editor/editor/contrib/linesOperations/browser/linesOperations.js";
import "monaco-editor/editor/contrib/indentation/browser/indentation.js";
import "../../node_modules/monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.css";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
import type { Diagnostic, Settings, SourceFile } from "../types";
(self as any).MonacoEnvironment = { getWorker: () => new EditorWorker() };
monaco.languages.register({ id: "devcpp" });
monaco.languages.setMonarchTokensProvider("devcpp", {
  tokenizer: {
    root: [
      [/^\s*#.*$/, "preprocessor"],
      [/\/\*/, "comment", "@comment"],
      [/\/\/.*$/, "comment"],
      [/"([^"\\]|\\.)*"/, "string"],
      [/'([^'\\]|\\.)*'/, "string"],
      [
        /\b(?:void|int|char|float|double|long|short|signed|unsigned|bool|auto|const|static|extern|volatile|struct|class|union|enum|typedef|sizeof|return|for|while|do|if|else|switch|case|default|break|continue|goto|namespace|using|public|private|protected|template|typename|virtual|override|new|delete|this|nullptr|true|false|inline|constexpr|noexcept)\b/,
        "keyword",
      ],
      [
        /\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b/,
        "number",
      ],
      [/[{}()[\];,.:+\-*/%=!<>?&|^~]+/, "operator"],
      [/[a-zA-Z_$][\w$]*/, "identifier"],
    ],
    comment: [
      [/[^/*]+/, "comment"],
      [/\*\//, "comment", "@pop"],
      [/[/*]/, "comment"],
    ],
  },
});
monaco.languages.setLanguageConfiguration("devcpp", {
  comments: { lineComment: "//", blockComment: ["/*", "*/"] },
  brackets: [
    ["{", "}"],
    ["[", "]"],
    ["(", ")"],
  ],
  autoClosingPairs: [
    { open: "{", close: "}" },
    { open: "[", close: "]" },
    { open: "(", close: ")" },
    { open: '"', close: '"', notIn: ["string"] },
    { open: "'", close: "'", notIn: ["string"] },
  ],
  surroundingPairs: [
    { open: "{", close: "}" },
    { open: "(", close: ")" },
    { open: "[", close: "]" },
    { open: '"', close: '"' },
  ],
  indentationRules: {
    increaseIndentPattern: /\{[^}"']*$/,
    decreaseIndentPattern: /^\s*\}/,
  },
  folding: {
    markers: { start: /^\s*#pragma\s+region/, end: /^\s*#pragma\s+endregion/ },
  },
});
monaco.editor.defineTheme("devcpp511", {
  base: "vs",
  inherit: false,
  rules: [
    { token: "", foreground: "000000" },
    { token: "keyword", foreground: "000000", fontStyle: "bold" },
    { token: "preprocessor", foreground: "008000" },
    { token: "comment", foreground: "007F7F", fontStyle: "italic" },
    { token: "string", foreground: "0000FF", fontStyle: "bold" },
    { token: "number", foreground: "800080" },
    { token: "operator", foreground: "FF0000", fontStyle: "bold" },
  ],
  colors: {
    "editor.background": "#FFFFFF",
    "editor.foreground": "#000000",
    "editorGutter.background": "#F0F0F0",
    "editorLineNumber.foreground": "#000000",
    "editorLineNumber.activeForeground": "#000000",
    "editor.lineHighlightBackground": "#CCFFFF",
    "editor.lineHighlightBorder": "#CCFFFF",
    "editor.selectionBackground": "#3399FF",
    "editor.inactiveSelectionBackground": "#C0C0C0",
    "editorCursor.foreground": "#000000",
    "editorIndentGuide.background1": "#C0C0C0",
    "editorIndentGuide.activeBackground1": "#909090",
    "editorBracketMatch.background": "#FF0000",
    "editorBracketMatch.border": "#FF0000",
    "editorBracketMatch.foreground": "#FFFFFF",
  },
});
export interface EditorHandle {
  editor: monaco.editor.IStandaloneCodeEditor;
  monaco: typeof monaco;
}
interface Props {
  files: SourceFile[];
  activeId: string;
  settings: Settings;
  overwrite: boolean;
  diagnostics: Diagnostic[];
  onChange: (id: string, text: string) => void;
  onCursor: (line: number, col: number, selection: number) => void;
  onReady: (h: EditorHandle) => void;
}
export function CodeEditor(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<string, monaco.editor.ITextModel>()),
    views = useRef(
      new Map<string, monaco.editor.ICodeEditorViewState | null>(),
    );
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const ed = monaco.editor.create(host.current!, {
      theme: "devcpp511",
      language: "devcpp",
      fontFamily: '"Courier New", "SimSun", monospace',
      fontSize: props.settings.fontSize,
      fontWeight: "normal",
      lineHeight: 19,
      minimap: { enabled: false },
      automaticLayout: true,
      lineNumbersMinChars: 2,
      lineDecorationsWidth: 12,
      glyphMargin: false,
      folding: true,
      showFoldingControls: "always",
      foldingStrategy: "indentation",
      renderLineHighlight: "line",
      renderLineHighlightOnlyWhenFocus: false,
      scrollBeyondLastLine: false,
      smoothScrolling: false,
      wordWrap: "off",
      padding: { top: 2, bottom: 0 },
      cursorBlinking: "blink",
      cursorStyle: "line",
      cursorWidth: 2,
      bracketPairColorization: { enabled: false },
      guides: { indentation: true, bracketPairs: false },
      occurrencesHighlight: "off",
      selectionHighlight: false,
      renderValidationDecorations: "on",
      contextmenu: true,
      quickSuggestions: false,
      parameterHints: { enabled: false },
      suggestOnTriggerCharacters: false,
      stickyScroll: { enabled: false },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      scrollbar: {
        verticalScrollbarSize: 16,
        horizontalScrollbarSize: 16,
        useShadows: false,
        alwaysConsumeMouseWheel: false,
      },
      accessibilitySupport: "off",
      ariaLabel: "C/C++ 代码编辑器",
      tabSize: props.settings.tabSize,
      insertSpaces: props.settings.insertSpaces,
    });
    editor.current = ed;
    latest.current.onReady({ editor: ed, monaco });
    const change = ed.onDidChangeModelContent(() => {
      const id = ed.getModel()?.uri.path.slice(1);
      if (id) latest.current.onChange(id, ed.getValue());
    });
    const cursor = ed.onDidChangeCursorSelection((e) => {
      const model = ed.getModel();
      latest.current.onCursor(
        e.selection.positionLineNumber,
        e.selection.positionColumn,
        model?.getValueInRange(e.selection).length || 0,
      );
    });
    const type = ed.onKeyDown((e) => {
      const key = e.browserEvent.key,
        selection = ed.getSelection(),
        model = ed.getModel();
      if (
        latest.current.overwrite &&
        key.length === 1 &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.browserEvent.isComposing &&
        selection?.isEmpty() &&
        model
      ) {
        e.preventDefault();
        e.stopPropagation();
        const end = Math.min(
          selection.startColumn + key.length,
          model.getLineMaxColumn(selection.startLineNumber),
        );
        ed.executeEdits("overtype", [
          {
            range: new monaco.Range(
              selection.startLineNumber,
              selection.startColumn,
              selection.startLineNumber,
              end,
            ),
            text: key,
            forceMoveMarkers: true,
          },
        ]);
      }
    });
    return () => {
      type.dispose();
      change.dispose();
      cursor.dispose();
      ed.dispose();
      for (const m of models.current.values()) m.dispose();
    };
  }, []);
  useEffect(() => {
    const ed = editor.current;
    if (!ed) return;
    for (const file of props.files) {
      let model = models.current.get(file.id);
      if (!model) {
        model = monaco.editor.createModel(
          file.content,
          "devcpp",
          monaco.Uri.parse("file:///" + file.id),
        );
        models.current.set(file.id, model);
      }
      model.updateOptions({
        tabSize: props.settings.tabSize,
        insertSpaces: props.settings.insertSpaces,
        bracketColorizationOptions: { enabled: false, independentColorPoolPerBracketType: false },
      });
    }
    for (const [id, model] of models.current)
      if (!props.files.some((f) => f.id === id)) {
        if (ed.getModel() === model) ed.setModel(null);
        model.dispose();
        models.current.delete(id);
      }
    const currentId = ed.getModel()?.uri.path.slice(1);
    if (currentId !== props.activeId) {
      if (currentId) views.current.set(currentId, ed.saveViewState());
      ed.setModel(models.current.get(props.activeId) || null);
      const view = views.current.get(props.activeId);
      if (view) ed.restoreViewState(view);
      ed.focus();
    }
    ed.updateOptions({
      fontSize: props.settings.fontSize,
      lineHeight: Math.round(props.settings.fontSize * 1.27),
      cursorStyle: props.overwrite ? "block" : "line",
    });
    for (const file of props.files) {
      const model = models.current.get(file.id)!;
      monaco.editor.setModelMarkers(
        model,
        "clang",
        props.diagnostics
          .filter((d) => d.file === file.name)
          .map((d) => ({
            startLineNumber: d.line,
            startColumn: d.column,
            endLineNumber: d.line,
            endColumn: d.column + 1,
            message: d.message,
            severity:
              d.severity === "warning"
                ? monaco.MarkerSeverity.Warning
                : d.severity === "note"
                  ? monaco.MarkerSeverity.Info
                  : monaco.MarkerSeverity.Error,
          })),
      );
    }
  }, [
    props.files,
    props.activeId,
    props.settings,
    props.overwrite,
    props.diagnostics,
  ]);
  return <div ref={host} className="code-editor" data-testid="code-editor" />;
}
