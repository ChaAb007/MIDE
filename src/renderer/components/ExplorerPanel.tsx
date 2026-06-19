import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  FilePlus2,
  Folder,
  FolderPlus,
  RefreshCw,
  Search
} from "lucide-react";
import type { ExplorerItem } from "../../shared/types";
import { CONNECTION_STATUS_ICON } from "../../shared/connectionTypes";
import { isConnectionFilePath } from "../../shared/connectionFileFormat";
import { isAgentRootFolder } from "../utils/explorerUtils";
import { useWorkspaceStore } from "../store/workspaceStore";
import { ExplorerContextMenu } from "./explorer/ExplorerContextMenu";

function TreeItem({ item, depth = 0 }: { item: ExplorerItem; depth?: number }) {
  const openTab = useWorkspaceStore((state) => state.openTab);
  const expandedFolders = useWorkspaceStore((state) => state.layout.expandedFolders);
  const toggleFolder = useWorkspaceStore((state) => state.toggleFolder);
  const selectFolder = useWorkspaceStore((state) => state.selectFolder);
  const selectedFolderId = useWorkspaceStore((state) => state.selectedFolderId);
  const openContextMenu = useWorkspaceStore((state) => state.openContextMenu);
  const bindAgentProjectFromFolder = useWorkspaceStore((state) => state.bindAgentProjectFromFolder);
  const agentRootPath = useWorkspaceStore((state) => state.agentRootPath);
  const getConnectionStatusForName = useWorkspaceStore((state) => state.getConnectionStatusForName);
  const isFolder = item.kind === "folder";
  const isExpanded = expandedFolders.includes(item.id);
  const isConnection = item.assetKind === "connection" || isConnectionFilePath(item.path);
  const displayName = isConnection ? item.name.replace(/\.conn$/, "") : item.name;
  const statusIcon = isConnection ? CONNECTION_STATUS_ICON[getConnectionStatusForName(displayName)] : null;

  return (
    <div>
      <button
        className={`tree-row ${isConnection ? "connection-row" : ""} ${selectedFolderId === item.id ? "selected" : ""}`}
        style={{ paddingLeft: 12 + depth * 14 }}
        draggable
        onContextMenu={(event) => {
          event.preventDefault();
          selectFolder(item.id);
          if (isAgentRootFolder(item, agentRootPath)) {
            bindAgentProjectFromFolder(item);
          }
          openContextMenu(event.clientX, event.clientY, item);
        }}
        onClick={() => {
          if (isFolder) {
            selectFolder(item.id);
            toggleFolder(item.id);
          } else {
            openTab({
              id: item.id,
              title: displayName,
              path: item.path,
              kind: isConnection ? "connection" : item.name.endsWith(".flow") ? "flow" : "code",
              language: item.name.endsWith(".yaml") || item.name.endsWith(".yml")
                ? "yaml"
                : item.name.endsWith(".json")
                  ? "json"
                  : item.name.endsWith(".md")
                    ? "markdown"
                    : item.name.endsWith(".py")
                      ? "python"
                      : isConnection
                        ? "yaml"
                        : undefined
            });
          }
        }}
      >
        {isFolder ? isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : <span className="file-dot" />}
        {statusIcon && <span className="connection-status">{statusIcon}</span>}
        <span>{displayName}</span>
      </button>
      {isFolder &&
        isExpanded &&
        item.children?.map((child) => <TreeItem key={child.id} item={child} depth={depth + 1} />)}
    </div>
  );
}

export function ExplorerPanel() {
  const explorer = useWorkspaceStore((state) => state.explorer);
  const contextMenu = useWorkspaceStore((state) => state.contextMenu);
  const handleMenuCommand = useWorkspaceStore((state) => state.handleMenuCommand);
  const setLayout = useWorkspaceStore((state) => state.setLayout);
  const createFileInSelectedFolder = useWorkspaceStore((state) => state.createFileInSelectedFolder);
  const createFolderInSelectedFolder = useWorkspaceStore((state) => state.createFolderInSelectedFolder);

  function promptForFile(): void {
    const name = window.prompt("File Name");
    if (name) {
      createFileInSelectedFolder(name);
    }
  }

  function promptForFolder(): void {
    const name = window.prompt("Folder Name");
    if (name) {
      createFolderInSelectedFolder(name);
    }
  }

  return (
    <section className="panel explorer-panel">
      <div className="explorer-toolbar">
        <button title="New File" onClick={promptForFile}>
          <FilePlus2 size={14} />
        </button>
        <button title="New Folder" onClick={promptForFolder}>
          <FolderPlus size={14} />
        </button>
        <button onClick={() => void handleMenuCommand("file.refresh")}>
          <RefreshCw size={14} />
        </button>
        <button onClick={() => setLayout({ expandedFolders: [] })}>
          <ChevronsDownUp size={14} />
        </button>
        <button title="Search Files" onClick={() => setLayout({ activity: "search", sidebarVisible: true })}>
          <Search size={14} />
        </button>
      </div>
      <div className="tree-root">
        {explorer.length === 0 ? (
          <div className="empty-panel">
            <Folder size={22} />
            <span>No workspace open</span>
          </div>
        ) : (
          explorer.map((item) => <TreeItem key={item.id} item={item} />)
        )}
      </div>
      {contextMenu && <ExplorerContextMenu x={contextMenu.x} y={contextMenu.y} item={contextMenu.item} />}
    </section>
  );
}
