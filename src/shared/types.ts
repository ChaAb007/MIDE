export type EnvironmentName = "DEV" | "QA" | "UAT" | "PROD";

export type AutoSaveMode = "off" | "afterDelay" | "onFocusChange";

export type DesktopMenuCommand =
  | "file.new"
  | "file.newAgent"
  | "file.open"
  | "file.save"
  | "file.saveAs"
  | "file.refresh"
  | "view.toggleFullScreen"
  | "view.activity.explorer"
  | "view.activity.search"
  | "view.activity.extensions"
  | "view.toggleSidebar"
  | "view.toggleBottomPanel"
  | "view.toggleRightPanel"
  | "window.switchWorkspace"
  | "help.documentation"
  | "help.keyboardShortcuts"
  | "help.releaseNotes"
  | "help.checkForUpdates"
  | "help.about"
  | "file.closeStudio"
  | "file.closeWindow"
  | "app.exit";

export type ActivityId = "explorer" | "search" | "extensions" | "debug";

export type PropertiesSection =
  | "agent"
  | "connections"
  | "cli"
  | "pipelines"
  | "metadata"
  | "capabilities"
  | "deployment"
  | "logging";

export type AgentType = "workflow" | "tool" | "rag" | "conversational" | "custom";

export type AgentModelNodeType =
  | "start"
  | "input"
  | "agent_step"
  | "prompt"
  | "validation"
  | "condition"
  | "transformation"
  | "tool_call"
  | "model_call"
  | "agent_call"
  | "memory"
  | "approval"
  | "output"
  | "end"
  | "custom";

export interface AgentModelNode {
  id: string;
  label: string;
  type: AgentModelNodeType;
  source?: {
    path: string;
    symbol: string;
    line: number;
  };
  implementationStatus: "implemented" | "missing" | "available";
}

export interface AgentModelConnection {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface AgentModel {
  id: string;
  name: string;
  type: AgentType;
  description: string;
  capabilities: string[];
  mainSourcePath: string;
  mainFlowPath: string;
  nodes: AgentModelNode[];
  connections: AgentModelConnection[];
  availableSteps: AgentModelNode[];
}

export interface SyncProblem {
  id: string;
  severity: "error" | "warning" | "suggestion";
  message: string;
  source: "code" | "flow" | "metadata";
  nodeId?: string;
}

export interface LifecycleState {
  hasUnsavedChanges: boolean;
  hasRunningTests: boolean;
  hasActiveDeployments: boolean;
}

export type AgentNodeType =
  | "start"
  | "input"
  | "prompt"
  | "validation"
  | "condition"
  | "toolCall"
  | "modelCall"
  | "agentCall"
  | "memory"
  | "transformation"
  | "approval"
  | "output"
  | "end";

export interface ExplorerItem {
  id: string;
  name: string;
  path: string;
  kind: "file" | "folder";
  assetKind?: "connection";
  children?: ExplorerItem[];
}

export interface WorkspaceTab {
  id: string;
  title: string;
  path: string;
  kind: "code" | "flow" | "markdown" | "config" | "connection";
  language?: "python" | "yaml" | "json" | "markdown";
  dirty?: boolean;
  pinned?: boolean;
}

export interface AgentMetadata {
  name: string;
  description: string;
  owner: string;
  department: string;
  businessDomain: string;
  version: string;
  tags: string[];
  environment: EnvironmentName;
  agentType?: AgentType;
}

export interface AgentFlowNodeData {
  [key: string]: unknown;
  label: string;
  description?: string;
  nodeType: AgentNodeType;
  tool?: string;
  model?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  retryPolicy?: string;
  timeoutMs?: number;
  errorHandling?: string;
  tags?: string[];
}

export interface LayoutPreferences {
  explorerWidth: number;
  propertiesWidth: number;
  bottomHeight: number;
  testPanelHeight: number;
  activity: ActivityId;
  sidebarVisible: boolean;
  bottomPanelVisible: boolean;
  rightPanelVisible: boolean;
  inspectorOpen: "properties" | "config" | "schema" | null;
  expandedFolders: string[];
  openTabs: WorkspaceTab[];
}

export interface PipelineStage {
  name: "Package" | "Build" | "Test" | "Deploy" | "Register";
  status: "Queued" | "Running" | "Success" | "Failed" | "Skipped";
  durationMs?: number;
  logs: string[];
}

export type ConnectionKind = "jira" | "meridian" | "llm" | "custom";

export interface ConnectionDefinition {
  id: string;
  name: string;
  kind: ConnectionKind;
  url?: string;
  authType?: string;
  provider?: string;
  model?: string;
  endpointUrl?: string;
  createdBy?: string;
  modifiedBy?: string;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  deploymentTarget: string;
  stages: Array<PipelineStage["name"]>;
  permissions: string[];
  createdBy?: string;
  modifiedBy?: string;
}

export type AuthProvider = "azure-ad" | "oauth2" | "oidc" | "saml";

export interface AuthUser {
  id: string;
  displayName: string;
  email: string;
  provider: AuthProvider;
  roles: string[];
}

export interface AuditRecord {
  createdBy?: string;
  modifiedBy?: string;
  testedBy?: string;
  deployedBy?: string;
  registeredBy?: string;
}

export interface AgentConnectionBinding {
  name?: string;
  url?: string;
  authType?: string;
}

export interface AgentLlmBinding {
  name?: string;
  provider?: string;
  model?: string;
  endpointUrl?: string;
}

export interface AgentCliSettings {
  pythonPath: string;
  runtimeVersion: string;
  buildCommands: string;
  packageCommands: string;
  customCommands: string;
}

export interface AgentDeploymentSettings {
  pipeline: string;
  target: string;
  environment: string;
  cluster: string;
  namespace: string;
  artifactSettings: string;
}

export interface AgentLoggingSettings {
  logFileLocation: string;
  logLevel: string;
  retentionPolicy: string;
  consoleCapture: boolean;
}

export interface AgentConfiguration extends AuditRecord {
  general: {
    name: string;
    description: string;
    version: string;
    type: AgentType;
    owner?: string;
    businessDomain?: string;
    tags?: string[];
  };
  connections: {
    jira?: AgentConnectionBinding;
    meridian?: AgentConnectionBinding;
    llm?: AgentLlmBinding;
    custom?: ConnectionDefinition[];
  };
  capabilities: string[];
  cli: AgentCliSettings;
  deployment: AgentDeploymentSettings;
  logging: AgentLoggingSettings;
  metadata: {
    owner?: string;
    department?: string;
    domain?: string;
    createdDate?: string;
    modifiedDate?: string;
    registeredInMeridian?: string;
    registrationDate?: string;
  };
}

export interface TestRunResult {
  status: "Passed" | "Failed" | "Warning";
  durationMs: number;
  trace: string[];
  output: Record<string, unknown>;
  errors: string[];
  warnings: string[];
  logs: string[];
}

export interface MeridianApi {
  layout: {
    load(): Promise<LayoutPreferences | null>;
    save(preferences: LayoutPreferences): Promise<void>;
  };
  test: {
    run(flowId: string, environment: EnvironmentName, input: string): Promise<TestRunResult>;
  };
  deployment: {
    runPipeline(projectId: string, pipelineName?: string, projectLogPath?: string): Promise<PipelineStage[]>;
  };
  plugins: {
    list(): Promise<Array<{ id: string; name: string; enabled: boolean }>>;
  };
  preferences: {
    loadAutoSaveMode(): Promise<AutoSaveMode>;
    saveAutoSaveMode(mode: AutoSaveMode): Promise<void>;
    onAutoSaveModeChanged(callback: (mode: AutoSaveMode) => void): () => void;
  };
  desktop: {
    onMenuCommand(callback: (command: DesktopMenuCommand) => void): () => void;
    updateLifecycleState(state: LifecycleState): Promise<void>;
    openPath(projectPath: string): Promise<void>;
  };
  connections: {
    list(): Promise<ConnectionDefinition[]>;
    save(connection: ConnectionDefinition): Promise<void>;
    remove(id: string): Promise<void>;
  };
  pipelines: {
    list(): Promise<PipelineDefinition[]>;
    save(pipeline: PipelineDefinition): Promise<void>;
    execute(
      projectId: string,
      pipelineName: string,
      projectLogPath?: string
    ): Promise<{ allowed: boolean; stages: PipelineStage[]; message?: string }>;
  };
  auth: {
    getCurrentUser(): Promise<AuthUser | null>;
    setProvider(provider: AuthProvider): Promise<void>;
  };
  logging: {
    append(projectLogPath: string, level: string, message: string): Promise<void>;
    captureRuntimeOutput(projectLogPath: string, output: string, stream: "stdout" | "stderr"): Promise<void>;
  };
  cli: {
    listCommands(): Promise<Array<{ name: string; description: string; status: "planned" | "available" }>>;
  };
  projectConnections: {
    loadState(agentRootPath: string): Promise<import("./connectionTypes.js").ConnectionStateDocument>;
    saveState(
      agentRootPath: string,
      state: import("./connectionTypes.js").ConnectionStateDocument
    ): Promise<void>;
    test(
      agentRootPath: string,
      connection: import("./connectionTypes.js").ProjectConnectionFile
    ): Promise<import("./connectionTypes.js").ConnectionTestResult>;
  };
}
