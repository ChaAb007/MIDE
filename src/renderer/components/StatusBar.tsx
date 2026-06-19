import { useWorkspaceStore } from "../store/workspaceStore";

export function StatusBar() {
  const metadata = useWorkspaceStore((state) => state.metadata);
  const metrics = useWorkspaceStore((state) => state.editorMetrics);

  return (
    <footer className="status-bar">
      <div>Meridian Studio | {metadata?.name ?? "No Workspace"}</div>
      <div>
        Ln {metrics.line} | Col {metrics.column} | UTF-8 | Spaces: 4 | Words: {metrics.words} | Characters:{" "}
        {metrics.characters} | File Type: {metrics.fileType}
      </div>
      <div>Confidential Enterprise Software</div>
    </footer>
  );
}
