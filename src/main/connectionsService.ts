import type { ConnectionDefinition } from "../shared/types.js";
import { readSetting, writeSetting } from "./database.js";
import { getCurrentUser } from "./authService.js";

const CONNECTIONS_KEY = "connections";

const DEFAULT_CONNECTIONS: ConnectionDefinition[] = [
  {
    id: "jira-prod",
    name: "jira-prod",
    kind: "jira",
    url: "https://jira.example.com",
    authType: "oauth2"
  },
  {
    id: "meridian-prod",
    name: "meridian-prod",
    kind: "meridian",
    url: "https://platform.meridian.local"
  },
  {
    id: "azure-gpt4",
    name: "azure-gpt4",
    kind: "llm",
    provider: "Azure OpenAI",
    model: "gpt-4",
    endpointUrl: "https://azure-openai.example.com"
  }
];

export function listConnections(): ConnectionDefinition[] {
  return readSetting<ConnectionDefinition[]>(CONNECTIONS_KEY) ?? DEFAULT_CONNECTIONS;
}

export function saveConnection(connection: ConnectionDefinition): void {
  const user = getCurrentUser();
  const connections = listConnections();
  const existing = connections.find((item) => item.id === connection.id);
  const next = existing
    ? connections.map((item) =>
        item.id === connection.id
          ? { ...connection, modifiedBy: user.displayName, createdBy: item.createdBy ?? user.displayName }
          : item
      )
    : [...connections, { ...connection, createdBy: user.displayName, modifiedBy: user.displayName }];
  writeSetting(CONNECTIONS_KEY, next);
}

export function removeConnection(id: string): void {
  writeSetting(
    CONNECTIONS_KEY,
    listConnections().filter((connection) => connection.id !== id)
  );
}
