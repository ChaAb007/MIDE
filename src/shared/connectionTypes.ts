export type ProjectConnectionType =
  | "jira"
  | "confluence"
  | "sharepoint"
  | "servicenow"
  | "salesforce"
  | "sap"
  | "database"
  | "rest-api"
  | "llm"
  | "custom";

export type ConnectionHealthStatus = "connected" | "failed" | "never-tested" | "disabled";

export type ConnectionAuthType = "oauth" | "oauth2" | "api-key" | "basic" | "bearer" | "none" | "custom";

export interface ProjectConnectionFile {
  name: string;
  type: ProjectConnectionType;
  url: string;
  authentication: {
    type: ConnectionAuthType;
  };
  description?: string;
  enabled?: boolean;
}

export interface ConnectionLogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
  operation?: string;
  requestId?: string;
  durationMs?: number;
}

export interface ConnectionRuntimeState {
  status: ConnectionHealthStatus;
  lastTestedAt?: string;
  latencyMs?: number;
  lastResponse?: string;
  logs: ConnectionLogEntry[];
}

export interface ConnectionStateDocument {
  version: 1;
  connections: Record<string, ConnectionRuntimeState>;
}

export interface ConnectionTestStep {
  name: string;
  status: "passed" | "failed" | "skipped";
  detail: string;
}

export interface ConnectionTestResult {
  connectionName: string;
  status: ConnectionHealthStatus;
  latencyMs: number;
  response: string;
  timestamp: string;
  steps: ConnectionTestStep[];
}

export interface ConnectionTelemetryEvent {
  connectionName: string;
  operation: string;
  durationMs: number;
  status: "success" | "failed" | "rejected";
  timestamp: string;
  requestId: string;
}

export const CONNECTION_STATUS_ICON: Record<ConnectionHealthStatus, string> = {
  connected: "🟢",
  failed: "🔴",
  "never-tested": "🟡",
  disabled: "⚪"
};

export const PROJECT_CONNECTION_TYPE_LABELS: Record<ProjectConnectionType, string> = {
  jira: "Jira",
  confluence: "Confluence",
  sharepoint: "SharePoint",
  servicenow: "ServiceNow",
  salesforce: "Salesforce",
  sap: "SAP",
  database: "Database",
  "rest-api": "REST API",
  llm: "LLM",
  custom: "Custom"
};

export const RUNTIME_CLIENT_MAP: Record<ProjectConnectionType, string> = {
  jira: "MeridianJiraClient",
  confluence: "MeridianConfluenceClient",
  sharepoint: "MeridianSharePointClient",
  servicenow: "MeridianServiceNowClient",
  salesforce: "MeridianSalesforceClient",
  sap: "MeridianSapClient",
  database: "MeridianDatabaseClient",
  "rest-api": "MeridianApiClient",
  llm: "MeridianLLMClient",
  custom: "MeridianCustomClient"
};
