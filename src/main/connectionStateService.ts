import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { ConnectionStateDocument, ConnectionRuntimeState } from "../shared/connectionTypes.js";

function resolveStatePath(agentRootPath: string): string {
  const relative = agentRootPath.replace(/^\/+/, "").replace(/\//g, path.sep);
  return path.join(app.getPath("userData"), "projects", relative, ".meridian", "connection-state.json");
}

function defaultState(): ConnectionStateDocument {
  return { version: 1, connections: {} };
}

export function loadConnectionState(agentRootPath: string): ConnectionStateDocument {
  const target = resolveStatePath(agentRootPath);
  if (!fs.existsSync(target)) {
    return defaultState();
  }

  try {
    return JSON.parse(fs.readFileSync(target, "utf8")) as ConnectionStateDocument;
  } catch {
    return defaultState();
  }
}

export function saveConnectionState(agentRootPath: string, state: ConnectionStateDocument): void {
  const target = resolveStatePath(agentRootPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(state, null, 2), "utf8");
}

export function upsertConnectionRuntimeState(
  agentRootPath: string,
  connectionName: string,
  patch: Partial<ConnectionRuntimeState>
): ConnectionStateDocument {
  const current = loadConnectionState(agentRootPath);
  const existing = current.connections[connectionName] ?? { status: "never-tested", logs: [] };
  current.connections[connectionName] = {
    ...existing,
    ...patch,
    logs: patch.logs ?? existing.logs
  };
  saveConnectionState(agentRootPath, current);
  return current;
}
