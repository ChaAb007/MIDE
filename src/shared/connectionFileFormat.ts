import type { ConnectionAuthType, ProjectConnectionFile, ProjectConnectionType } from "./connectionTypes.js";

export function connectionFileName(name: string): string {
  return `${name}.conn`;
}

export function connectionDisplayName(fileName: string): string {
  return fileName.endsWith(".conn") ? fileName.slice(0, -5) : fileName;
}

export function isConnectionFilePath(path: string): boolean {
  return path.endsWith(".conn");
}

export function isConnectionsFolder(item: { kind: string; name: string; path: string }): boolean {
  return item.kind === "folder" && item.name === "connections";
}

export function serializeConnectionFile(connection: ProjectConnectionFile): string {
  return `name: ${connection.name}
type: ${connection.type}
url: ${connection.url}

authentication:
  type: ${connection.authentication.type}

description: ${connection.description ?? ""}
enabled: ${connection.enabled !== false}
`;
}

function readScalar(content: string, key: string): string {
  const match = content.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim() ?? "";
}

function readAuthType(content: string): ConnectionAuthType {
  const block = content.match(/authentication:\s*\n\s*type:\s*(\S+)/);
  const value = block?.[1]?.trim() ?? "oauth";
  return value as ConnectionAuthType;
}

export function parseConnectionFile(content: string, fallbackName = "connection"): ProjectConnectionFile {
  const enabledRaw = readScalar(content, "enabled");
  return {
    name: readScalar(content, "name") || fallbackName,
    type: (readScalar(content, "type") || "custom") as ProjectConnectionType,
    url: readScalar(content, "url"),
    authentication: { type: readAuthType(content) },
    description: readScalar(content, "description") || undefined,
    enabled: enabledRaw !== "false"
  };
}

export function normalizeConnectionName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");
}
