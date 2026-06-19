import { useEffect, useRef } from "react";
import type { ExplorerItem } from "../../../shared/types";
import { isConnectionFilePath, isConnectionsFolder, parseConnectionFile } from "../../../shared/connectionFileFormat";
import { isAgentRootFolder } from "../../utils/explorerUtils";
import { useWorkspaceStore } from "../../store/workspaceStore";

interface ExplorerContextMenuProps {
  x: number;
  y: number;
  item: ExplorerItem;
}

export function ExplorerContextMenu({ x, y, item }: ExplorerContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const closeContextMenu = useWorkspaceStore((state) => state.closeContextMenu);
  const selectFolder = useWorkspaceStore((state) => state.selectFolder);
  const bindAgentProjectFromFolder = useWorkspaceStore((state) => state.bindAgentProjectFromFolder);
  const createFileInSelectedFolder = useWorkspaceStore((state) => state.createFileInSelectedFolder);
  const createFolderInSelectedFolder = useWorkspaceStore((state) => state.createFolderInSelectedFolder);
  const renameExplorerItem = useWorkspaceStore((state) => state.renameExplorerItem);
  const refreshExplorerItem = useWorkspaceStore((state) => state.refreshExplorerItem);
  const openInSystemExplorer = useWorkspaceStore((state) => state.openInSystemExplorer);
  const copyExplorerPath = useWorkspaceStore((state) => state.copyExplorerPath);
  const openAgentProperties = useWorkspaceStore((state) => state.openAgentProperties);
  const deleteExplorerItem = useWorkspaceStore((state) => state.deleteExplorerItem);
  const runAgentLifecycleAction = useWorkspaceStore((state) => state.runAgentLifecycleAction);
  const openAddConnectionDialog = useWorkspaceStore((state) => state.openAddConnectionDialog);
  const openEditConnectionDialog = useWorkspaceStore((state) => state.openEditConnectionDialog);
  const openConnectionTestDialog = useWorkspaceStore((state) => state.openConnectionTestDialog);
  const openConnectionLogsDialog = useWorkspaceStore((state) => state.openConnectionLogsDialog);
  const duplicateProjectConnection = useWorkspaceStore((state) => state.duplicateProjectConnection);
  const toggleProjectConnectionDisabled = useWorkspaceStore((state) => state.toggleProjectConnectionDisabled);
  const deleteProjectConnection = useWorkspaceStore((state) => state.deleteProjectConnection);
  const agentRootPath = useWorkspaceStore((state) => state.agentRootPath);
  const fileContents = useWorkspaceStore((state) => state.fileContents);
  const isAgentRoot = isAgentRootFolder(item, agentRootPath);
  const isConnections = isConnectionsFolder(item);
  const isConnection = item.assetKind === "connection" || isConnectionFilePath(item.path);
  const connectionEnabled = isConnection
    ? parseConnectionFile(fileContents[item.path] ?? "", item.name).enabled !== false
    : true;

  useEffect(() => {
    function onPointerDown(event: MouseEvent): void {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeContextMenu();
      }
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        closeContextMenu();
      }
    }

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeContextMenu]);

  function runAction(action: () => void): void {
    selectFolder(item.id);
    if (isAgentRoot) {
      bindAgentProjectFromFolder(item);
    }
    action();
    closeContextMenu();
  }

  function promptRename(): void {
    const nextName = window.prompt("Rename", item.name);
    if (nextName?.trim()) {
      renameExplorerItem(item.id, nextName.trim());
    }
  }

  function promptNewFile(): void {
    const name = window.prompt("File Name");
    if (name?.trim()) {
      createFileInSelectedFolder(name.trim());
    }
  }

  function promptNewFolder(): void {
    const name = window.prompt("Folder Name");
    if (name?.trim()) {
      createFolderInSelectedFolder(name.trim());
    }
  }

  function confirmDelete(): void {
    if (window.confirm(`Delete ${item.name}?`)) {
      deleteExplorerItem(item.id);
    }
  }

  return (
    <div
      ref={menuRef}
      className="explorer-context-menu"
      style={{ top: y, left: x }}
      role="menu"
      aria-label={`${item.name} context menu`}
    >
      {isAgentRoot && (
        <>
          <button role="menuitem" onClick={() => runAction(promptNewFile)}>
            New File
          </button>
          <button role="menuitem" onClick={() => runAction(promptNewFolder)}>
            New Folder
          </button>
          <button role="menuitem" onClick={() => runAction(promptRename)}>
            Rename
          </button>
          <button role="menuitem" onClick={() => runAction(() => refreshExplorerItem(item.id))}>
            Refresh
          </button>
          <button role="menuitem" onClick={() => runAction(() => openInSystemExplorer(item.path))}>
            Open In Explorer
          </button>
          <button role="menuitem" onClick={() => runAction(() => copyExplorerPath(item.path))}>
            Copy Path
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" onClick={() => runAction(() => runAgentLifecycleAction("build"))}>
            Build
          </button>
          <button role="menuitem" onClick={() => runAction(() => runAgentLifecycleAction("test"))}>
            Test
          </button>
          <button role="menuitem" onClick={() => runAction(() => runAgentLifecycleAction("package"))}>
            Package
          </button>
          <button role="menuitem" onClick={() => runAction(() => runAgentLifecycleAction("deploy"))}>
            Deploy
          </button>
          <button role="menuitem" onClick={() => runAction(() => runAgentLifecycleAction("register"))}>
            Register
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" onClick={() => runAction(() => openAgentProperties("agent"))}>
            Properties
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" className="danger" onClick={() => runAction(confirmDelete)}>
            Delete
          </button>
        </>
      )}

      {isConnections && (
        <>
          <button role="menuitem" onClick={() => runAction(openAddConnectionDialog)}>
            Add Connection
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" onClick={() => runAction(promptRename)}>
            Rename
          </button>
          <button role="menuitem" onClick={() => runAction(() => refreshExplorerItem(item.id))}>
            Refresh
          </button>
          <button role="menuitem" onClick={() => runAction(() => copyExplorerPath(item.path))}>
            Copy Path
          </button>
        </>
      )}

      {isConnection && (
        <>
          <button role="menuitem" onClick={() => runAction(() => openEditConnectionDialog(item.path))}>
            Edit
          </button>
          <button role="menuitem" onClick={() => runAction(() => openConnectionTestDialog(item.path))}>
            Test Connection
          </button>
          <button role="menuitem" onClick={() => runAction(() => openConnectionLogsDialog(item.path))}>
            View Logs
          </button>
          <button role="menuitem" onClick={() => runAction(() => duplicateProjectConnection(item.path))}>
            Duplicate
          </button>
          <button role="menuitem" onClick={() => runAction(() => toggleProjectConnectionDisabled(item.path))}>
            {connectionEnabled ? "Disable" : "Enable"}
          </button>
          <button role="menuitem" className="danger" onClick={() => runAction(() => deleteProjectConnection(item.path))}>
            Delete
          </button>
        </>
      )}

      {item.kind === "folder" && !isAgentRoot && !isConnections && (
        <>
          <button role="menuitem" onClick={() => runAction(promptNewFile)}>
            New File
          </button>
          <button role="menuitem" onClick={() => runAction(promptNewFolder)}>
            New Folder
          </button>
          <button role="menuitem" onClick={() => runAction(promptRename)}>
            Rename
          </button>
          <button role="menuitem" onClick={() => runAction(() => refreshExplorerItem(item.id))}>
            Refresh
          </button>
          <button role="menuitem" onClick={() => runAction(() => openInSystemExplorer(item.path))}>
            Open In Explorer
          </button>
          <button role="menuitem" onClick={() => runAction(() => copyExplorerPath(item.path))}>
            Copy Path
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" className="danger" onClick={() => runAction(confirmDelete)}>
            Delete
          </button>
        </>
      )}

      {item.kind === "file" && !isConnection && (
        <>
          <button role="menuitem" onClick={() => runAction(() => copyExplorerPath(item.path))}>
            Copy Path
          </button>
          <div className="context-menu-separator" role="separator" />
          <button role="menuitem" className="danger" onClick={() => runAction(confirmDelete)}>
            Delete
          </button>
        </>
      )}
    </div>
  );
}
