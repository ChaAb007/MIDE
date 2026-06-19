import Editor from "@monaco-editor/react";
import type { WorkspaceTab } from "../../../shared/types";
import { useWorkspaceStore } from "../../store/workspaceStore";

export function CodeEditor({ tab }: { tab?: WorkspaceTab }) {
  const fileContents = useWorkspaceStore((state) => state.fileContents);
  const updateFileContent = useWorkspaceStore((state) => state.updateFileContent);
  const updateEditorMetrics = useWorkspaceStore((state) => state.updateEditorMetrics);
  const highlightFlowNodeForSymbol = useWorkspaceStore((state) => state.highlightFlowNodeForSymbol);
  const language = tab?.language ?? "yaml";
  const value = fileContents[tab?.path ?? ""] ?? `// ${tab?.title ?? "Untitled"}\n`;
  const updateMetrics = (text: string, line = 1, column = 1) => {
    updateEditorMetrics({
      line,
      column,
      words: text.trim() ? text.trim().split(/\s+/).length : 0,
      characters: text.length,
      fileType: language.toUpperCase()
    });
  };

  return (
    <div className="editor-frame">
      <Editor
        theme="vs-dark"
        language={language}
        value={value}
        onChange={(nextValue) => {
          if (tab?.path) {
            updateFileContent(tab.path, nextValue ?? "");
          }
        }}
        onMount={(editor) => {
          updateMetrics(editor.getValue(), editor.getPosition()?.lineNumber ?? 1, editor.getPosition()?.column ?? 1);
          editor.onDidChangeCursorPosition((event) => {
            updateMetrics(editor.getValue(), event.position.lineNumber, event.position.column);
          });
          editor.onDidChangeModelContent(() => {
            updateMetrics(editor.getValue(), editor.getPosition()?.lineNumber ?? 1, editor.getPosition()?.column ?? 1);
          });
          editor.addAction({
            id: "meridian.open-flow-node",
            label: "Open Flow: Highlight Agent Step",
            contextMenuGroupId: "navigation",
            contextMenuOrder: 1.5,
            run: () => {
              const position = editor.getPosition();
              const model = editor.getModel();
              if (!position || !model) {
                return;
              }

              const line = model.getLineContent(position.lineNumber);
              const currentLineMatch = line.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
              const previousLine = position.lineNumber > 1 ? model.getLineContent(position.lineNumber - 1) : "";
              const previousLineMatch = previousLine.includes("@agent_step") ? currentLineMatch : null;
              const word = model.getWordAtPosition(position)?.word;

              highlightFlowNodeForSymbol(previousLineMatch?.[1] ?? currentLineMatch?.[1] ?? word ?? "");
            }
          });
        }}
        options={{
          automaticLayout: true,
          minimap: { enabled: true },
          fontSize: 13,
          fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
          lineNumbers: "on",
          glyphMargin: true,
          folding: true,
          renderLineHighlight: "all",
          scrollbar: { verticalScrollbarSize: 12, horizontalScrollbarSize: 12 },
          wordWrap: "off",
          multiCursorModifier: "ctrlCmd"
        }}
      />
    </div>
  );
}
