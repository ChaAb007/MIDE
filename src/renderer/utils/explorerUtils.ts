import type { ExplorerItem } from "../../shared/types";
import { connectionDisplayName, isConnectionFilePath } from "../../shared/connectionFileFormat";

export interface AgentProjectPaths {
  agentYml: string;
  deploymentYml: string;
  agentLog: string;
  connectionsDir?: string;
  meridianProject?: string;
}

function findChildByName(item: ExplorerItem, name: string): ExplorerItem | undefined {
  return item.children?.find((child) => child.name.toLowerCase() === name.toLowerCase());
}

function findNestedChild(item: ExplorerItem, folderName: string, fileName: string): ExplorerItem | undefined {
  const folder = findChildByName(item, folderName);
  return folder?.children?.find((child) => child.name.toLowerCase() === fileName.toLowerCase());
}

export function resolveProjectPathsFromFolder(item: ExplorerItem): AgentProjectPaths | null {
  if (item.kind !== "folder") {
    return null;
  }

  const agentYml = findChildByName(item, "agent.yml") ?? findChildByName(item, "agent.yaml");
  if (!agentYml) {
    return null;
  }

  const deploymentYml = findChildByName(item, "deployment.yml") ?? findChildByName(item, "deployment.yaml");
  const mainPy = findChildByName(item, "main.py");
  const connectionsFolder = findChildByName(item, "connections");
  if (!deploymentYml && !mainPy && !connectionsFolder) {
    return null;
  }

  const logsFolder = findChildByName(item, "logs");
  const agentLog =
    logsFolder?.children?.find((child) => child.name === "agent.log") ??
    findChildByName(item, "agent.log");

  const meridianFolder = findChildByName(item, ".meridian");
  const meridianProject = meridianFolder?.children?.find((child) => child.name === "project.json");

  const rootPath = item.path.replace(/\/$/, "");

  return {
    agentYml: agentYml.path,
    deploymentYml: deploymentYml?.path ?? `${rootPath}/deployment.yml`,
    agentLog: agentLog?.path ?? `${rootPath}/logs/agent.log`,
    connectionsDir: connectionsFolder?.path ?? `${rootPath}/connections`,
    meridianProject: meridianProject?.path
  };
}

export function isAgentRootFolder(item: ExplorerItem, agentRootPath: string | null): boolean {
  if (item.kind !== "folder") {
    return false;
  }

  if (agentRootPath && item.path === agentRootPath) {
    return true;
  }

  if (resolveProjectPathsFromFolder(item) !== null) {
    return true;
  }

  const agentYml = findChildByName(item, "agent.yml") ?? findChildByName(item, "agent.yaml");
  if (!agentYml) {
    return false;
  }

  return (
    findChildByName(item, "deployment.yml") !== undefined ||
    findChildByName(item, "main.py") !== undefined ||
    findChildByName(item, "connections") !== undefined ||
    findChildByName(item, "flows") !== undefined
  );
}

export function findExplorerItem(items: ExplorerItem[], id: string): ExplorerItem | null {
  for (const item of items) {
    if (item.id === id) {
      return item;
    }

    if (item.children) {
      const found = findExplorerItem(item.children, id);
      if (found) {
        return found;
      }
    }
  }

  return null;
}

export function findAgentRootInExplorer(items: ExplorerItem[]): ExplorerItem | null {
  for (const item of items) {
    if (isAgentRootFolder(item, null)) {
      return item;
    }

    if (item.children) {
      const nested = findAgentRootInExplorer(item.children);
      if (nested) {
        return nested;
      }
    }
  }

  return null;
}

export function removeExplorerItem(items: ExplorerItem[], id: string): ExplorerItem[] {
  return items
    .filter((item) => item.id !== id)
    .map((item) =>
      item.children ? { ...item, children: removeExplorerItem(item.children, id) } : item
    );
}

export function renameExplorerItem(items: ExplorerItem[], id: string, name: string): ExplorerItem[] {
  return items.map((item) => {
    if (item.id === id) {
      const parentPath = item.path.replace(/\/[^/]+$/, "");
      const path = parentPath ? `${parentPath}/${name}` : `/${name}`;
      return { ...item, name, path };
    }

    if (item.children) {
      return { ...item, children: renameExplorerItem(item.children, id, name) };
    }

    return item;
  });
}

export function findFolderByPath(items: ExplorerItem[], folderPath: string): ExplorerItem | null {
  for (const item of items) {
    if (item.path === folderPath) {
      return item;
    }

    if (item.children) {
      const found = findFolderByPath(item.children, folderPath);
      if (found) {
        return found;
      }
    }
  }

  return null;
}

export function insertConnectionExplorerItem(
  items: ExplorerItem[],
  connectionsFolderPath: string,
  connectionItem: ExplorerItem
): ExplorerItem[] {
  return items.map((item) => {
    if (item.path === connectionsFolderPath && item.kind === "folder") {
      return { ...item, children: [...(item.children ?? []), connectionItem] };
    }

    if (item.children) {
      return { ...item, children: insertConnectionExplorerItem(item.children, connectionsFolderPath, connectionItem) };
    }

    return item;
  });
}

export function syncConnectionExplorerItems(items: ExplorerItem[]): ExplorerItem[] {
  return items.map((item) => {
    const children = item.children ? syncConnectionExplorerItems(item.children) : undefined;

    if (isConnectionFilePath(item.path) || item.name.endsWith(".conn")) {
      return {
        ...item,
        name: connectionDisplayName(item.name),
        assetKind: "connection",
        children
      };
    }

    return children ? { ...item, children } : item;
  });
}

export function removeConnectionExplorerItem(items: ExplorerItem[], connectionPath: string): ExplorerItem[] {
  return items
    .map((item) =>
      item.children ? { ...item, children: removeConnectionExplorerItem(item.children, connectionPath) } : item
    )
    .filter((item) => item.path !== connectionPath);
}

export function clampContextMenuPosition(
  x: number,
  y: number,
  menuWidth = 220,
  menuHeight = 520
): { x: number; y: number } {
  const maxX = window.innerWidth - menuWidth - 8;
  const maxY = window.innerHeight - menuHeight - 8;
  return {
    x: Math.max(8, Math.min(x, maxX)),
    y: Math.max(8, Math.min(y, maxY))
  };
}
