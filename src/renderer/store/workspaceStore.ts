import { create } from "zustand";
import type {
  AgentConfiguration,
  AgentMetadata,
  AgentModel,
  AgentType,
  AutoSaveMode,
  DesktopMenuCommand,
  ExplorerItem,
  MeridianApi,
  LayoutPreferences,
  PipelineStage,
  PropertiesSection,
  TestRunResult,
  WorkspaceTab
} from "../../shared/types";
import type { NewAgentInput } from "../../shared/agentLifecycle";
import type {
  ConnectionHealthStatus,
  ConnectionRuntimeState,
  ConnectionTestResult,
  ProjectConnectionFile
} from "../../shared/connectionTypes";
import {
  connectionFileName,
  connectionDisplayName,
  isConnectionFilePath,
  isConnectionsFolder,
  normalizeConnectionName,
  parseConnectionFile,
  serializeConnectionFile
} from "../../shared/connectionFileFormat";
import { generateAgentProject } from "../../shared/agentProjectGenerator";
import {
  agentConfigurationFromProject,
  applyAgentConfiguration,
  parseAgentConfigurationFromFiles
} from "../services/agentConfigSync";
import {
  findAgentRootInExplorer,
  findExplorerItem,
  findFolderByPath,
  insertConnectionExplorerItem,
  removeConnectionExplorerItem,
  syncConnectionExplorerItems,
  isAgentRootFolder,
  removeExplorerItem,
  renameExplorerItem,
  resolveProjectPathsFromFolder,
  clampContextMenuPosition
} from "../utils/explorerUtils";
import {
  addAvailableStepToFlow,
  createFlowDefinition,
  createFlowReactEdges,
  createFlowReactNodes,
  reorderAgentStep,
  syncModelFromCode,
  validateAgentModel
} from "../sync/agentModelSync";

export type AgentLifecycleAction = "build" | "test" | "package" | "deploy" | "register";

const defaultLayout: LayoutPreferences = {
  explorerWidth: 280,
  propertiesWidth: 360,
  bottomHeight: 180,
  testPanelHeight: 330,
  activity: "explorer",
  sidebarVisible: true,
  bottomPanelVisible: true,
  rightPanelVisible: false,
  inspectorOpen: null,
  expandedFolders: [],
  openTabs: []
};

export type { NewAgentInput };

interface WorkspaceState {
  explorer: ExplorerItem[];
  metadata: AgentMetadata | null;
  tabs: WorkspaceTab[];
  fileContents: Record<string, string>;
  agentModel: AgentModel | null;
  agentConfiguration: AgentConfiguration | null;
  projectPaths: {
    agentYml: string;
    deploymentYml: string;
    agentLog: string;
    connectionsDir?: string;
    meridianProject?: string;
  } | null;
  agentRootPath: string | null;
  syncProblems: ReturnType<typeof validateAgentModel>;
  activeTabId: string;
  layout: LayoutPreferences;
  selectedNodeId: string | null;
  testResult: TestRunResult | null;
  pipeline: PipelineStage[];
  pipelineResults: Record<string, PipelineStage[]>;
  autoSaveMode: AutoSaveMode;
  isNewAgentDialogOpen: boolean;
  isPropertiesDialogOpen: boolean;
  propertiesSection: PropertiesSection;
  contextMenu: { x: number; y: number; item: ExplorerItem } | null;
  connectionRuntimeState: Record<string, ConnectionRuntimeState>;
  connectionDialog: {
    mode: "add" | "edit" | "test" | "logs";
    connectionPath?: string;
    draft: ProjectConnectionFile;
  } | null;
  connectionTestResult: ConnectionTestResult | null;
  selectedFolderId: string | null;
  editorMetrics: {
    line: number;
    column: number;
    words: number;
    characters: number;
    fileType: string;
  };
  statusMessage: string;
  setLayout: (layout: Partial<LayoutPreferences>) => void;
  setInspector: (section: LayoutPreferences["inspectorOpen"]) => void;
  openTab: (tab: WorkspaceTab) => void;
  closeTab: (id: string) => void;
  updateFileContent: (path: string, value: string) => void;
  toggleFolder: (id: string) => void;
  selectFolder: (id: string) => void;
  createFileInSelectedFolder: (name: string) => void;
  createFolderInSelectedFolder: (name: string) => void;
  updateEditorMetrics: (metrics: Partial<WorkspaceState["editorMetrics"]>) => void;
  openNewAgentDialog: () => void;
  closeNewAgentDialog: () => void;
  createAgent: (input: NewAgentInput) => void;
  updateAgentConfiguration: (configuration: AgentConfiguration) => void;
  bindAgentProjectFromFolder: (folder: ExplorerItem) => boolean;
  openContextMenu: (x: number, y: number, item: ExplorerItem) => void;
  closeContextMenu: () => void;
  openAgentProperties: (section?: PropertiesSection) => void;
  closeAgentProperties: () => void;
  setPropertiesSection: (section: PropertiesSection) => void;
  renameExplorerItem: (id: string, name: string) => void;
  deleteExplorerItem: (id: string) => void;
  refreshExplorerItem: (id: string) => void;
  copyExplorerPath: (path: string) => void;
  openInSystemExplorer: (path: string) => void;
  runAgentLifecycleAction: (action: AgentLifecycleAction) => void;
  loadConnectionRuntimeState: () => Promise<void>;
  openAddConnectionDialog: () => void;
  openEditConnectionDialog: (connectionPath: string) => void;
  openConnectionTestDialog: (connectionPath: string) => void;
  openConnectionLogsDialog: (connectionPath: string) => void;
  closeConnectionDialog: () => void;
  addProjectConnection: (connection: ProjectConnectionFile) => void;
  saveProjectConnection: (connectionPath: string, connection: ProjectConnectionFile) => void;
  testProjectConnectionByPath: (connectionPath: string) => Promise<void>;
  duplicateProjectConnection: (connectionPath: string) => void;
  toggleProjectConnectionDisabled: (connectionPath: string) => void;
  deleteProjectConnection: (connectionPath: string) => void;
  getConnectionStatusForName: (name: string) => ConnectionRuntimeState["status"];
  addStepToFlow: (nodeId: string) => void;
  reorderFlowStep: (nodeId: string, direction: "up" | "down") => void;
  openSourceForNode: (nodeId: string) => void;
  highlightFlowNodeForSymbol: (symbol: string) => void;
  setActiveTab: (id: string) => void;
  setSelectedNode: (id: string | null) => void;
  initialize: () => Promise<void>;
  handleMenuCommand: (command: DesktopMenuCommand) => Promise<void>;
  setAutoSaveMode: (mode: AutoSaveMode) => void;
  runDeployment: () => Promise<void>;
  setTestResult: (result: TestRunResult | null) => void;
}

function isLegacySampleWorkspacePayload(raw: string): boolean {
  return (
    raw.includes("jira-ticket-agent") ||
    raw.includes("JIRA-TICKET-AGENT") ||
    raw.includes("/agent.yaml") ||
    raw.includes("create_ticket.flow") ||
    raw.includes('"path":"/"') ||
    raw.includes('"path": "/"')
  );
}

function purgeLegacySampleWorkspace(): void {
  const snapshot = localStorage.getItem("meridian.workspaceSnapshot");
  if (snapshot && isLegacySampleWorkspacePayload(snapshot)) {
    localStorage.removeItem("meridian.workspaceSnapshot");
  }

  const layoutRaw = localStorage.getItem("meridian.layout");
  if (layoutRaw && isLegacySampleWorkspacePayload(layoutRaw)) {
    try {
      const layout = JSON.parse(layoutRaw) as LayoutPreferences;
      layout.openTabs = [];
      layout.expandedFolders = layout.expandedFolders?.filter((id) => !id.includes("sample")) ?? [];
      localStorage.setItem("meridian.layout", JSON.stringify(layout));
    } catch {
      localStorage.removeItem("meridian.layout");
    }
  }
}

function sanitizeTreeName(value: string): string {
  return value.trim().replace(/[\\:*?"<>|]/g, "-");
}

function findFolderPath(items: ExplorerItem[], folderId: string | null): string {
  if (!folderId) {
    return items[0]?.path ?? "/";
  }

  for (const item of items) {
    if (item.id === folderId && item.kind === "folder") {
      return item.path;
    }

    if (item.children) {
      const result = findFolderPath(item.children, folderId);
      if (result !== "/") {
        return result;
      }
    }
  }

  return items[0]?.path ?? "/";
}

function insertExplorerItem(items: ExplorerItem[], folderId: string | null, itemToInsert: ExplorerItem): ExplorerItem[] {
  if (!folderId && items[0]?.kind === "folder") {
    const [root, ...rest] = items;
    return [{ ...root, children: [...(root.children ?? []), itemToInsert] }, ...rest];
  }

  return items.map((item) => {
    if (item.id === folderId && item.kind === "folder") {
      return { ...item, children: [...(item.children ?? []), itemToInsert] };
    }

    if (item.children) {
      return { ...item, children: insertExplorerItem(item.children, folderId, itemToInsert) };
    }

    return item;
  });
}

function saveWorkspaceSnapshot(state: {
  explorer: ExplorerItem[];
  metadata: AgentMetadata | null;
  tabs: WorkspaceTab[];
  fileContents: Record<string, string>;
  agentModel: AgentModel | null;
  activeTabId: string;
  agentConfiguration?: AgentConfiguration | null;
  projectPaths?: WorkspaceState["projectPaths"];
  agentRootPath?: string | null;
  pipelineResults?: Record<string, PipelineStage[]>;
}): void {
  localStorage.setItem("meridian.workspaceSnapshot", JSON.stringify(state));
}

function loadWorkspaceSnapshot(): {
  explorer: ExplorerItem[];
  metadata: AgentMetadata | null;
  tabs: WorkspaceTab[];
  fileContents: Record<string, string>;
  agentModel: AgentModel | null;
  activeTabId: string;
  agentConfiguration?: AgentConfiguration | null;
  projectPaths?: WorkspaceState["projectPaths"];
  agentRootPath?: string | null;
  pipelineResults?: Record<string, PipelineStage[]>;
} | null {
  const saved = localStorage.getItem("meridian.workspaceSnapshot");
  return saved ? (JSON.parse(saved) as ReturnType<typeof loadWorkspaceSnapshot>) : null;
}

function captureWorkspaceSnapshot(state: WorkspaceState) {
  return {
    explorer: state.explorer,
    metadata: state.metadata,
    tabs: state.tabs,
    fileContents: state.fileContents,
    agentModel: state.agentModel,
    activeTabId: state.activeTabId,
    agentConfiguration: state.agentConfiguration,
    projectPaths: state.projectPaths,
    agentRootPath: state.agentRootPath,
    pipelineResults: state.pipelineResults
  };
}

export function getMeridianApi(): MeridianApi {
  if (window.meridian) {
    return window.meridian;
  }

  return {
    layout: {
      load: async () => {
        const saved = localStorage.getItem("meridian.layout");
        return saved ? (JSON.parse(saved) as LayoutPreferences) : null;
      },
      save: async (preferences) => {
        localStorage.setItem("meridian.layout", JSON.stringify(preferences));
      }
    },
    test: {
      run: async (flowId, environment) => ({
        status: "Passed",
        durationMs: 512,
        trace: ["Start", "Agent Step", "End"],
        output: { flowId, environment },
        errors: [],
        warnings: ["Running with browser fallback services."],
        logs: ["Executed fallback local test runner"]
      })
    },
    deployment: {
      runPipeline: async () => [
        { name: "Package", status: "Success", durationMs: 900, logs: ["Package completed"] },
        { name: "Build", status: "Success", durationMs: 1200, logs: ["Build completed"] },
        { name: "Test", status: "Success", durationMs: 1000, logs: ["Tests passed"] },
        { name: "Deploy", status: "Success", durationMs: 1400, logs: ["Deploy completed"] },
        { name: "Register", status: "Success", durationMs: 800, logs: ["Register completed"] }
      ]
    },
    plugins: {
      list: async () => []
    },
    preferences: {
      loadAutoSaveMode: async () =>
        (localStorage.getItem("meridian.autoSaveMode") as AutoSaveMode | null) ?? "afterDelay",
      saveAutoSaveMode: async (mode) => {
        localStorage.setItem("meridian.autoSaveMode", mode);
      },
      onAutoSaveModeChanged: () => () => undefined
    },
    desktop: {
      onMenuCommand: () => () => undefined,
      updateLifecycleState: async () => undefined,
      openPath: async () => undefined
    },
    connections: {
      list: async () => {
        const stored = localStorage.getItem("meridian.connections");
        if (stored) {
          return JSON.parse(stored);
        }
        return [
          { id: "jira-prod", name: "jira-prod", kind: "jira", url: "https://jira.example.com", authType: "oauth2" },
          { id: "meridian-prod", name: "meridian-prod", kind: "meridian", url: "https://platform.meridian.local" },
          {
            id: "azure-gpt4",
            name: "azure-gpt4",
            kind: "llm",
            provider: "Azure OpenAI",
            model: "gpt-4",
            endpointUrl: "https://azure-openai.example.com"
          }
        ];
      },
      save: async (connection) => {
        const items = JSON.parse(localStorage.getItem("meridian.connections") ?? "[]");
        localStorage.setItem(
          "meridian.connections",
          JSON.stringify([...items.filter((item: { id: string }) => item.id !== connection.id), connection])
        );
      },
      remove: async (id) => {
        const items = JSON.parse(localStorage.getItem("meridian.connections") ?? "[]");
        localStorage.setItem("meridian.connections", JSON.stringify(items.filter((item: { id: string }) => item.id !== id)));
      }
    },
    pipelines: {
      list: async () => {
        const stored = localStorage.getItem("meridian.pipelines");
        if (stored) {
          return JSON.parse(stored);
        }
        return [
          {
            id: "dev",
            name: "dev",
            deploymentTarget: "development",
            stages: ["Package", "Build", "Test", "Deploy", "Register"],
            permissions: ["pipeline.dev.execute"]
          },
          {
            id: "qa",
            name: "qa",
            deploymentTarget: "quality-assurance",
            stages: ["Package", "Build", "Test", "Deploy", "Register"],
            permissions: ["pipeline.qa.execute"]
          },
          {
            id: "prod",
            name: "prod",
            deploymentTarget: "production",
            stages: ["Package", "Build", "Test", "Deploy", "Register"],
            permissions: ["pipeline.prod.execute"]
          }
        ];
      },
      save: async (pipeline) => {
        const items = JSON.parse(localStorage.getItem("meridian.pipelines") ?? "[]");
        localStorage.setItem(
          "meridian.pipelines",
          JSON.stringify([...items.filter((item: { id: string }) => item.id !== pipeline.id), pipeline])
        );
      },
      execute: async (projectId, pipelineName, projectLogPath) => ({
        allowed: pipelineName !== "prod",
        stages: [
          { name: "Package", status: "Success", durationMs: 900, logs: [`Package completed for ${projectId}`] },
          { name: "Build", status: "Success", durationMs: 1200, logs: ["Build completed"] },
          { name: "Test", status: "Success", durationMs: 1000, logs: ["Tests passed"] },
          { name: "Deploy", status: "Success", durationMs: 1400, logs: ["Deploy completed"] },
          { name: "Register", status: "Success", durationMs: 800, logs: ["Register completed"] }
        ] as PipelineStage[],
        message: pipelineName === "prod" ? "Access Denied\nUser does not have permission to execute this pipeline." : undefined
      })
    },
    auth: {
      getCurrentUser: async () => ({
        id: "local-dev-user",
        displayName: "Meridian Developer",
        email: "developer@meridian.local",
        provider: "azure-ad",
        roles: ["agent.developer", "pipeline.dev.execute", "pipeline.qa.execute"]
      }),
      setProvider: async () => undefined
    },
    logging: {
      append: async (projectLogPath, level, message) => {
        const key = `meridian.log.${projectLogPath}`;
        const current = localStorage.getItem(key) ?? "";
        localStorage.setItem(key, `${current}${new Date().toISOString()} ${level} ${message}\n`);
      },
      captureRuntimeOutput: async (projectLogPath, output, stream) => {
        const key = `meridian.log.${projectLogPath}`;
        const current = localStorage.getItem(key) ?? "";
        const level = stream === "stderr" ? "ERROR" : "INFO";
        localStorage.setItem(
          key,
          `${current}${output
            .split(/\r?\n/)
            .filter(Boolean)
            .map((line) => `${new Date().toISOString()} ${level} ${line}`)
            .join("\n")}\n`
        );
      }
    },
    cli: {
      listCommands: async () => [
        { name: "meridian create-agent", description: "Create a new Meridian agent project.", status: "planned" as const },
        { name: "meridian build", description: "Build the current agent project.", status: "planned" as const },
        { name: "meridian test", description: "Run agent tests locally.", status: "planned" as const },
        { name: "meridian package", description: "Package the agent for deployment.", status: "planned" as const },
        { name: "meridian deploy --pipeline dev", description: "Deploy using the dev pipeline.", status: "planned" as const },
        { name: "meridian deploy --pipeline prod", description: "Deploy using the prod pipeline.", status: "planned" as const },
        { name: "meridian register", description: "Register the agent with Meridian Platform.", status: "planned" as const }
      ]
    },
    projectConnections: {
      loadState: async (agentRootPath) => {
        const key = `meridian.connectionState.${agentRootPath}`;
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : { version: 1, connections: {} };
      },
      saveState: async (agentRootPath, state) => {
        localStorage.setItem(`meridian.connectionState.${agentRootPath}`, JSON.stringify(state));
      },
      test: async (agentRootPath, connection) => {
        const latencyMs = 120 + Math.floor(Math.random() * 80);
        const status = connection.enabled === false ? "disabled" : "connected";
        const key = `meridian.connectionState.${agentRootPath}`;
        const current = JSON.parse(localStorage.getItem(key) ?? '{"version":1,"connections":{}}');
        const logEntry = {
          timestamp: new Date().toISOString(),
          level: status === "connected" ? "success" : "error",
          message: status === "connected" ? "Connected" : "Connection test failed",
          operation: "test-connection",
          durationMs: latencyMs
        };
        current.connections[connection.name] = {
          status,
          lastTestedAt: new Date().toISOString(),
          latencyMs,
          lastResponse: `${connection.type} connection validated`,
          logs: [...(current.connections[connection.name]?.logs ?? []), logEntry]
        };
        localStorage.setItem(key, JSON.stringify(current));
        return {
          connectionName: connection.name,
          status,
          latencyMs,
          response: `${connection.type} connection validated`,
          timestamp: new Date().toISOString(),
          steps: [
            { name: "DNS Resolution", status: "passed", detail: "Resolved host" },
            { name: "Endpoint Reachability", status: "passed", detail: connection.url },
            { name: "SSL Validation", status: "passed", detail: "Certificate valid" },
            { name: "Authentication Validation", status: "passed", detail: connection.authentication.type },
            { name: "Service Validation", status: "passed", detail: "Service ready" }
          ]
        };
      }
    }
  };
}

function buildInitialConnectionRuntimeState(
  fileContents: Record<string, string>
): Record<string, ConnectionRuntimeState> {
  const state: Record<string, ConnectionRuntimeState> = {};

  for (const [path, content] of Object.entries(fileContents)) {
    if (!isConnectionFilePath(path)) {
      continue;
    }

    const connection = parseConnectionFile(content, connectionDisplayName(path.split("/").pop() ?? ""));
    state[connection.name] = {
      status: connection.enabled === false ? "disabled" : "never-tested",
      logs: []
    };
  }

  return state;
}

function mergeConnectionRuntimeState(
  persisted: Record<string, ConnectionRuntimeState>,
  fileContents: Record<string, string>,
  connectionsDir?: string
): Record<string, ConnectionRuntimeState> {
  const merged = { ...persisted };
  if (!connectionsDir) {
    return merged;
  }

  for (const [path, content] of Object.entries(fileContents)) {
    if (!path.startsWith(`${connectionsDir}/`) || !isConnectionFilePath(path)) {
      continue;
    }

    const connection = parseConnectionFile(content, connectionDisplayName(path.split("/").pop() ?? ""));
    if (connection.enabled === false) {
      merged[connection.name] = {
        ...(merged[connection.name] ?? { logs: [] }),
        status: "disabled"
      };
    } else if (!merged[connection.name]) {
      merged[connection.name] = { status: "never-tested", logs: [] };
    }
  }

  return merged;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  explorer: [],
  metadata: null,
  tabs: [],
  fileContents: {},
  agentModel: null,
  agentConfiguration: null,
  projectPaths: null,
  agentRootPath: null,
  syncProblems: [],
  activeTabId: "",
  layout: defaultLayout,
  selectedNodeId: null,
  testResult: null,
  autoSaveMode: "afterDelay",
  isNewAgentDialogOpen: false,
  isPropertiesDialogOpen: false,
  propertiesSection: "agent",
  contextMenu: null,
  connectionRuntimeState: {},
  connectionDialog: null,
  connectionTestResult: null,
  selectedFolderId: null,
  editorMetrics: {
    line: 1,
    column: 1,
    words: 0,
    characters: 0,
    fileType: "Plain Text"
  },
  statusMessage: "Create an agent to get started",
  pipeline: [
    { name: "Package", status: "Queued", logs: [] },
    { name: "Build", status: "Queued", logs: [] },
    { name: "Test", status: "Queued", logs: [] },
    { name: "Deploy", status: "Queued", logs: [] },
    { name: "Register", status: "Queued", logs: [] }
  ],
  pipelineResults: {},
  setLayout: (layout) => {
    const next = { ...get().layout, ...layout };
    set({ layout: next });
    void getMeridianApi().layout.save(next);
  },
  setInspector: (section) => {
    const nextSection = get().layout.inspectorOpen === section ? null : section;
    get().setLayout({
      inspectorOpen: nextSection,
      rightPanelVisible: Boolean(nextSection),
      explorerWidth: nextSection ? Math.min(get().layout.explorerWidth, 260) : get().layout.explorerWidth,
      propertiesWidth: nextSection ? Math.max(get().layout.propertiesWidth, 320) : get().layout.propertiesWidth
    });
  },
  openTab: (tab) => {
    const tabs = get().tabs;
    const nextTabs = tabs.some((existing) => existing.id === tab.id) ? tabs : [...tabs, tab];
    set({
      tabs: nextTabs,
      activeTabId: tab.id
    });
    void getMeridianApi().layout.save({ ...get().layout, openTabs: nextTabs });
  },
  closeTab: (id) => {
    const tabs = get().tabs.filter((tab) => tab.id !== id || tab.pinned);
    set({ tabs, activeTabId: tabs[0]?.id ?? "" });
    void getMeridianApi().layout.save({ ...get().layout, openTabs: tabs });
  },
  updateFileContent: (path, value) => {
    const currentModel = get().agentModel;
    const syncedModel =
      currentModel && path === currentModel.mainSourcePath ? syncModelFromCode(currentModel, path, value) : currentModel;
    const fileContents = {
      ...get().fileContents,
      [path]: value,
      ...(syncedModel ? { [syncedModel.mainFlowPath]: createFlowDefinition(syncedModel) } : {})
    };
    const tabs = get().tabs.map((tab) => (tab.path === path ? { ...tab, dirty: true } : tab));
    set({
      fileContents,
      tabs,
      agentModel: syncedModel,
      syncProblems: syncedModel ? validateAgentModel(syncedModel) : get().syncProblems,
      statusMessage: syncedModel && path === syncedModel.mainSourcePath ? "Code synced to Agent Model" : get().statusMessage
    });
    saveWorkspaceSnapshot({
      explorer: get().explorer,
      metadata: get().metadata,
      tabs,
      fileContents,
      agentModel: syncedModel,
      activeTabId: get().activeTabId
    });
  },
  toggleFolder: (id) => {
    const expandedFolders = get().layout.expandedFolders.includes(id)
      ? get().layout.expandedFolders.filter((folderId) => folderId !== id)
      : [...get().layout.expandedFolders, id];
    get().setLayout({ expandedFolders });
  },
  selectFolder: (id) => set({ selectedFolderId: id }),
  createFileInSelectedFolder: (name) => {
    const safeName = sanitizeTreeName(name);
    if (!safeName) {
      return;
    }

    const folderPath = findFolderPath(get().explorer, get().selectedFolderId);
    const path = `${folderPath.replace(/\/$/, "")}/${safeName}`;
    const item: ExplorerItem = { id: `${path}-${Date.now()}`, name: safeName, path, kind: "file" };
    const explorer = insertExplorerItem(get().explorer, get().selectedFolderId, item);
    const fileContents = { ...get().fileContents, [path]: "" };
    set({ explorer, fileContents, statusMessage: `Created file ${safeName}` });
    get().openTab({
      id: item.id,
      title: safeName,
      path,
      kind: safeName.endsWith(".flow") ? "flow" : safeName.endsWith(".md") ? "markdown" : "code",
      language: safeName.endsWith(".py")
        ? "python"
        : safeName.endsWith(".yml") || safeName.endsWith(".yaml")
          ? "yaml"
          : safeName.endsWith(".json")
            ? "json"
            : safeName.endsWith(".md")
              ? "markdown"
              : undefined,
      dirty: true
    });
  },
  createFolderInSelectedFolder: (name) => {
    const safeName = sanitizeTreeName(name);
    if (!safeName) {
      return;
    }

    const folderPath = findFolderPath(get().explorer, get().selectedFolderId);
    const path = `${folderPath.replace(/\/$/, "")}/${safeName}`;
    const item: ExplorerItem = { id: `${path}-${Date.now()}`, name: safeName, path, kind: "folder", children: [] };
    const explorer = insertExplorerItem(get().explorer, get().selectedFolderId, item);
    set({
      explorer,
      selectedFolderId: item.id,
      statusMessage: `Created folder ${safeName}`,
      layout: { ...get().layout, expandedFolders: [...get().layout.expandedFolders, item.id] }
    });
    void getMeridianApi().layout.save({ ...get().layout, expandedFolders: [...get().layout.expandedFolders, item.id] });
  },
  updateEditorMetrics: (metrics) => {
    set({ editorMetrics: { ...get().editorMetrics, ...metrics } });
  },
  openNewAgentDialog: () => set({ isNewAgentDialogOpen: true }),
  closeNewAgentDialog: () => set({ isNewAgentDialogOpen: false }),
  createAgent: (input) => {
    const project = generateAgentProject(input);
    const agentConfiguration = agentConfigurationFromProject(
      project.metadata,
      input.capabilities,
      "dev",
      project.paths.agentLog.replace(`${project.rootPath}/`, "")
    );
    const nextState = {
      explorer: project.explorer,
      metadata: project.metadata,
      tabs: project.tabs,
      fileContents: project.fileContents,
      agentModel: project.agentModel,
      activeTabId: project.tabs[0]?.id ?? ""
    };
    const syncProblems = validateAgentModel(project.agentModel);
    const initialConnectionRuntimeState = buildInitialConnectionRuntimeState(project.fileContents);
    set({
      ...nextState,
      agentConfiguration,
      projectPaths: {
        agentYml: project.paths.agentYml,
        deploymentYml: project.paths.deploymentYml,
        agentLog: project.paths.agentLog,
        connectionsDir: project.paths.connectionsDir,
        meridianProject: project.paths.meridianProject
      },
      agentRootPath: project.rootPath,
      connectionRuntimeState: initialConnectionRuntimeState,
      syncProblems,
      selectedNodeId: null,
      isNewAgentDialogOpen: false,
      layout: {
        ...get().layout,
        activity: "explorer",
        expandedFolders: ["workspace", project.metadata.name, `${project.metadata.name}-connections`],
        openTabs: project.tabs,
        sidebarVisible: true
      },
      statusMessage: `Created ${project.metadata.name}`
    });
    void getMeridianApi().projectConnections.saveState(project.rootPath, {
      version: 1,
      connections: initialConnectionRuntimeState
    });
    saveWorkspaceSnapshot({
      ...nextState,
      agentConfiguration,
      projectPaths: {
        agentYml: project.paths.agentYml,
        deploymentYml: project.paths.deploymentYml,
        agentLog: project.paths.agentLog,
        connectionsDir: project.paths.connectionsDir,
        meridianProject: project.paths.meridianProject
      },
      agentRootPath: project.rootPath,
      pipelineResults: {}
    });
    void getMeridianApi().layout.save({
      ...get().layout,
      activity: "explorer",
      expandedFolders: ["workspace", project.metadata.name],
      openTabs: project.tabs,
      sidebarVisible: true
    });
    void getMeridianApi().logging.append(project.paths.agentLog, "INFO", "Agent Started");
    void (async () => {
      const user = await getMeridianApi().auth.getCurrentUser();
      if (user) {
        set({
          agentConfiguration: { ...agentConfiguration, createdBy: user.displayName, modifiedBy: user.displayName }
        });
      }
    })();
  },
  updateAgentConfiguration: (configuration) => {
    void (async () => {
      const paths = get().projectPaths;
      if (!paths) {
        return;
      }

      const user = await getMeridianApi().auth.getCurrentUser();
      const configWithAudit = {
        ...(user ? { ...configuration, modifiedBy: user.displayName } : configuration),
        metadata: {
          ...configuration.metadata,
          modifiedDate: new Date().toISOString()
        }
      };
      const fileContents = applyAgentConfiguration(
        get().fileContents,
        paths.agentYml,
        paths.deploymentYml,
        configWithAudit,
        paths.meridianProject
      );
      const tabs = get().tabs.map((tab) =>
        tab.path === paths.agentYml ||
        tab.path === paths.deploymentYml ||
        tab.path === paths.meridianProject
          ? { ...tab, dirty: false }
          : tab
      );
      const currentMetadata = get().metadata;
      const metadata = currentMetadata
        ? {
            ...currentMetadata,
            name: configWithAudit.general.name,
            description: configWithAudit.general.description,
            version: configWithAudit.general.version,
            agentType: configWithAudit.general.type,
            tags: configWithAudit.general.tags ?? configWithAudit.capabilities,
            owner: configWithAudit.metadata.owner ?? currentMetadata.owner,
            department: configWithAudit.metadata.department ?? currentMetadata.department,
            businessDomain: configWithAudit.metadata.domain ?? currentMetadata.businessDomain
          }
        : null;

      set({
        agentConfiguration: configWithAudit,
        fileContents,
        tabs,
        metadata,
        statusMessage: "Agent configuration updated"
      });
      saveWorkspaceSnapshot({
        explorer: get().explorer,
        metadata,
        tabs,
        fileContents,
        agentModel: get().agentModel,
        activeTabId: get().activeTabId,
        agentConfiguration: configWithAudit,
        projectPaths: paths,
        agentRootPath: get().agentRootPath,
        pipelineResults: get().pipelineResults
      });
    })();
  },
  bindAgentProjectFromFolder: (folder) => {
    if (!isAgentRootFolder(folder, get().agentRootPath)) {
      return false;
    }

    const paths = resolveProjectPathsFromFolder(folder);
    if (!paths) {
      return false;
    }

    const fileContents = get().fileContents;
    const agentYml = fileContents[paths.agentYml] ?? "";
    const deploymentYml = paths.deploymentYml ? fileContents[paths.deploymentYml] ?? "" : "";
    const meridianProject = paths.meridianProject ? fileContents[paths.meridianProject] : undefined;
    const configuration = agentYml
      ? parseAgentConfigurationFromFiles(agentYml, deploymentYml, meridianProject, get().agentConfiguration ?? undefined)
      : get().agentConfiguration;

    if (!configuration) {
      return false;
    }

    const existingMetadata = get().metadata;
    const metadata: AgentMetadata = existingMetadata
      ? {
          ...existingMetadata,
          name: configuration.general.name,
          description: configuration.general.description,
          version: configuration.general.version,
          agentType: configuration.general.type,
          tags: configuration.general.tags ?? configuration.capabilities,
          owner: configuration.general.owner ?? existingMetadata.owner,
          department: configuration.metadata.department ?? existingMetadata.department,
          businessDomain: configuration.general.businessDomain ?? existingMetadata.businessDomain,
          environment: (configuration.deployment.environment as AgentMetadata["environment"]) ?? existingMetadata.environment
        }
      : {
          name: configuration.general.name,
          description: configuration.general.description,
          owner: configuration.general.owner ?? "",
          department: configuration.metadata.department ?? "",
          businessDomain: configuration.general.businessDomain ?? "",
          version: configuration.general.version,
          tags: configuration.general.tags ?? configuration.capabilities,
          environment: configuration.deployment.environment as AgentMetadata["environment"],
          agentType: configuration.general.type
        };

    set({
      agentRootPath: folder.path,
      projectPaths: { ...paths, connectionsDir: paths.connectionsDir ?? `${folder.path}/connections` },
      agentConfiguration: configuration,
      metadata
    });

    void get().loadConnectionRuntimeState();

    return true;
  },
  openContextMenu: (x, y, item) => {
    const clamped = clampContextMenuPosition(x, y);
    set({ contextMenu: { x: clamped.x, y: clamped.y, item } });
  },
  closeContextMenu: () => set({ contextMenu: null }),
  openAgentProperties: (section = "agent") => {
    const selectedFolderId = get().selectedFolderId;
    const agentRootPath = get().agentRootPath;
    const folder =
      get().contextMenu?.item ??
      (selectedFolderId ? findExplorerItem(get().explorer, selectedFolderId) : null) ??
      (agentRootPath ? findFolderByPath(get().explorer, agentRootPath) : null) ??
      findAgentRootInExplorer(get().explorer);

    if (!folder || !get().bindAgentProjectFromFolder(folder)) {
      set({ statusMessage: "Right-click an agent project folder to open properties." });
      return;
    }

    set({
      isPropertiesDialogOpen: true,
      propertiesSection: section,
      contextMenu: null,
      statusMessage: `Opened properties for ${folder.name}`
    });
  },
  closeAgentProperties: () => set({ isPropertiesDialogOpen: false }),
  setPropertiesSection: (section) => set({ propertiesSection: section }),
  renameExplorerItem: (id, name) => {
    const safeName = sanitizeTreeName(name);
    if (!safeName) {
      return;
    }

    set({
      explorer: renameExplorerItem(get().explorer, id, safeName),
      statusMessage: `Renamed to ${safeName}`
    });
  },
  deleteExplorerItem: (id) => {
    const item = findExplorerItem(get().explorer, id);
    if (!item) {
      return;
    }

    const deletingAgent = isAgentRootFolder(item, get().agentRootPath);
    set({
      explorer: removeExplorerItem(get().explorer, id),
      ...(deletingAgent
        ? {
            metadata: null,
            agentModel: null,
            agentConfiguration: null,
            projectPaths: null,
            agentRootPath: null,
            tabs: [],
            activeTabId: "",
            fileContents: {},
            syncProblems: [],
            testResult: null
          }
        : {}),
      statusMessage: `Deleted ${item.name}`
    });
  },
  refreshExplorerItem: (_id) => {
    set({ statusMessage: "Explorer refreshed" });
  },
  copyExplorerPath: (path) => {
    void navigator.clipboard.writeText(path);
    set({ statusMessage: `Copied path: ${path}` });
  },
  openInSystemExplorer: (path) => {
    void getMeridianApi().desktop.openPath(path);
    set({ statusMessage: `Opened in Explorer: ${path}` });
  },
  runAgentLifecycleAction: (action) => {
    const folder = get().contextMenu?.item ?? findAgentRootInExplorer(get().explorer);
    if (folder) {
      get().bindAgentProjectFromFolder(folder);
    }

    const logPath = get().projectPaths?.agentLog;
    const projectName = get().metadata?.name ?? get().agentConfiguration?.general.name ?? "agent";

    if (action === "deploy") {
      get().setLayout({ bottomPanelVisible: true });
      void get().runDeployment();
      return;
    }

    if (action === "test") {
      get().setLayout({ rightPanelVisible: true, bottomPanelVisible: true });
      get().setInspector("properties");
      set({ statusMessage: "Test panel opened in the inspector." });
      return;
    }

    const messages: Record<Exclude<AgentLifecycleAction, "deploy" | "test">, string> = {
      build: "Build started",
      package: "Package started",
      register: "Register started"
    };

    if (logPath) {
      void getMeridianApi().logging.append(logPath, "INFO", messages[action]);
    }

    if (action === "register") {
      const currentConfig = get().agentConfiguration;
      if (currentConfig) {
        void getMeridianApi()
          .auth.getCurrentUser()
          .then((user) => {
            const registeredInMeridian = `meridian://${projectName}`;
            get().updateAgentConfiguration({
              ...currentConfig,
              registeredBy: user?.displayName,
              metadata: {
                ...currentConfig.metadata,
                registeredInMeridian,
                registrationDate: new Date().toISOString()
              }
            });
            set({
              pipelineResults: {
                ...get().pipelineResults,
                [currentConfig.deployment.pipeline]: [
                  { name: "Package", status: "Success", logs: [] },
                  { name: "Build", status: "Success", logs: [] },
                  { name: "Test", status: "Success", logs: [] },
                  { name: "Deploy", status: "Success", logs: [] },
                  { name: "Register", status: "Success", logs: [] }
                ]
              }
            });
          });
      }
    }

    if (action === "build" || action === "package") {
      set({
        pipelineResults: {
          ...get().pipelineResults,
          [get().agentConfiguration?.deployment.pipeline ?? "dev"]: [
            { name: "Package", status: action === "package" ? "Success" : "Success", logs: [] },
            { name: "Build", status: action === "build" ? "Success" : "Queued", logs: [] },
            { name: "Test", status: "Queued", logs: [] },
            { name: "Deploy", status: "Queued", logs: [] },
            { name: "Register", status: "Failed", logs: ["Not registered"] }
          ]
        }
      });
    }

    set({ statusMessage: `${messages[action]} for ${projectName}` });
  },
  addStepToFlow: (nodeId) => {
    const model = get().agentModel;
    if (!model) {
      return;
    }

    const nextModel = addAvailableStepToFlow(model, nodeId);
    const fileContents = {
      ...get().fileContents,
      [nextModel.mainFlowPath]: createFlowDefinition(nextModel)
    };
    const tabs = get().tabs.map((tab) => (tab.path === nextModel.mainFlowPath ? { ...tab, dirty: true } : tab));

    set({
      agentModel: nextModel,
      fileContents,
      tabs,
      syncProblems: validateAgentModel(nextModel),
      selectedNodeId: nodeId,
      statusMessage: `Added ${nodeId} to flow`
    });
    saveWorkspaceSnapshot({
      explorer: get().explorer,
      metadata: get().metadata,
      tabs,
      fileContents,
      agentModel: nextModel,
      activeTabId: get().activeTabId
    });
  },
  reorderFlowStep: (nodeId, direction) => {
    const model = get().agentModel;
    if (!model) {
      return;
    }

    const nextModel = reorderAgentStep(model, nodeId, direction);
    const fileContents = {
      ...get().fileContents,
      [nextModel.mainFlowPath]: createFlowDefinition(nextModel)
    };
    const tabs = get().tabs.map((tab) => (tab.path === nextModel.mainFlowPath ? { ...tab, dirty: true } : tab));

    set({
      agentModel: nextModel,
      fileContents,
      tabs,
      syncProblems: validateAgentModel(nextModel),
      selectedNodeId: nodeId,
      statusMessage: `Updated flow order for ${nodeId}`
    });
    saveWorkspaceSnapshot({
      explorer: get().explorer,
      metadata: get().metadata,
      tabs,
      fileContents,
      agentModel: nextModel,
      activeTabId: get().activeTabId
    });
  },
  openSourceForNode: (nodeId) => {
    const node = get().agentModel?.nodes.find((item) => item.id === nodeId);
    if (!node?.source) {
      set({ statusMessage: `No source implementation for ${nodeId}` });
      return;
    }

    get().openTab({
      id: node.source.path,
      title: node.source.path.split("/").pop() ?? "main.py",
      path: node.source.path,
      kind: "code",
      language: "python"
    });
    set({ selectedNodeId: nodeId, statusMessage: `Opened ${node.source.symbol} at line ${node.source.line}` });
  },
  highlightFlowNodeForSymbol: (symbol) => {
    const model = get().agentModel;
    const node = model?.nodes.find((item) => item.id === symbol);
    if (!model || !node) {
      set({ statusMessage: `No flow node found for ${symbol}` });
      return;
    }

    get().openTab({
      id: model.mainFlowPath,
      title: "main.flow",
      path: model.mainFlowPath,
      kind: "flow"
    });
    set({ selectedNodeId: node.id, statusMessage: `Highlighted ${symbol} in flow` });
  },
  setActiveTab: (id) => set({ activeTabId: id }),
  setSelectedNode: (id) => set({ selectedNodeId: id }),
  initialize: async () => {
    purgeLegacySampleWorkspace();

    const meridian = getMeridianApi();
    const [layout, autoSaveMode] = await Promise.all([
      meridian.layout.load(),
      meridian.preferences.loadAutoSaveMode()
    ]);
    const snapshot = loadWorkspaceSnapshot();
    const mergedLayout = {
      ...defaultLayout,
      ...(layout ?? {}),
      openTabs: layout?.openTabs?.length ? layout.openTabs : []
    };
    if ((mergedLayout.activity as string) === "settings") {
      mergedLayout.activity = "explorer";
    }

    const explorer = syncConnectionExplorerItems(snapshot?.explorer ?? []);
    const fileContents = snapshot?.fileContents ?? {};
    let agentRootPath = snapshot?.agentRootPath ?? null;
    let projectPaths = snapshot?.projectPaths ?? null;
    let agentConfiguration = snapshot?.agentConfiguration ?? null;
    const pipelineResults = snapshot?.pipelineResults ?? {};

    if (!agentRootPath) {
      const root = findAgentRootInExplorer(explorer);
      if (root) {
        agentRootPath = root.path;
        projectPaths = resolveProjectPathsFromFolder(root);
      }
    }

    if (!agentConfiguration && projectPaths && fileContents[projectPaths.agentYml]) {
      agentConfiguration = parseAgentConfigurationFromFiles(
        fileContents[projectPaths.agentYml],
        projectPaths.deploymentYml ? fileContents[projectPaths.deploymentYml] ?? "" : "",
        projectPaths.meridianProject ? fileContents[projectPaths.meridianProject] : undefined
      );
    }

    const tabs = snapshot?.tabs ?? (layout?.openTabs?.length ? layout.openTabs : []);
    const activeTabId = snapshot?.activeTabId ?? tabs[0]?.id ?? "";

    set({
      layout: mergedLayout,
      tabs,
      fileContents,
      agentModel: snapshot?.agentModel ?? null,
      syncProblems: snapshot?.agentModel ? validateAgentModel(snapshot.agentModel) : [],
      activeTabId,
      explorer,
      metadata: snapshot?.metadata ?? null,
      agentRootPath,
      projectPaths,
      agentConfiguration,
      pipelineResults,
      autoSaveMode,
      connectionRuntimeState: {},
      statusMessage: explorer.length > 0 ? "Workspace loaded" : "Create an agent to get started"
    });
    if (agentRootPath) {
      void get().loadConnectionRuntimeState();
    }
  },
  handleMenuCommand: async (command) => {
    if (command === "file.save" || command === "file.saveAs") {
      const tabs = get().tabs.map((tab) => ({ ...tab, dirty: false }));
      set({ tabs, statusMessage: command === "file.save" ? "Saved" : "Saved As" });
      saveWorkspaceSnapshot({
        explorer: get().explorer,
        metadata: get().metadata,
        tabs,
        fileContents: get().fileContents,
        agentModel: get().agentModel,
        activeTabId: get().activeTabId
      });
      return;
    }

    if (command === "file.refresh") {
      await get().initialize();
      return;
    }

    if (command === "file.new" || command === "file.newAgent") {
      get().openNewAgentDialog();
      return;
    }

    if (command === "file.open") {
      get().openNewAgentDialog();
      set({ statusMessage: "Create a new agent project to open a workspace." });
      return;
    }

    if (command === "file.closeStudio") {
      localStorage.removeItem("meridian.workspaceSnapshot");
      set({
        explorer: [],
        metadata: null,
        tabs: [],
        fileContents: {},
        activeTabId: "",
        selectedNodeId: null,
        agentModel: null,
        agentConfiguration: null,
        projectPaths: null,
        agentRootPath: null,
        connectionRuntimeState: {},
        isPropertiesDialogOpen: false,
        contextMenu: null,
        syncProblems: [],
        testResult: null,
        statusMessage: "Create an agent to get started"
      });
      return;
    }

    if (command === "view.activity.explorer") {
      get().setLayout({ activity: "explorer", sidebarVisible: true });
      return;
    }

    if (command === "view.activity.search") {
      get().setLayout({ activity: "search", sidebarVisible: true });
      return;
    }

    if (command === "view.activity.extensions") {
      get().setLayout({ activity: "extensions", sidebarVisible: true });
      return;
    }

    if (command === "view.toggleSidebar") {
      get().setLayout({ sidebarVisible: !get().layout.sidebarVisible });
      return;
    }

    if (command === "view.toggleBottomPanel") {
      get().setLayout({ bottomPanelVisible: !get().layout.bottomPanelVisible });
      return;
    }

    if (command === "view.toggleRightPanel") {
      const nextVisible = !get().layout.rightPanelVisible;
      get().setLayout({
        rightPanelVisible: nextVisible,
        inspectorOpen: nextVisible ? (get().layout.inspectorOpen ?? "properties") : null
      });
      return;
    }

    if (command.startsWith("help.")) {
      set({ statusMessage: command.replace("help.", "Help: ") });
    }
  },
  setAutoSaveMode: (mode) => {
    set({ autoSaveMode: mode });
    void getMeridianApi().preferences.saveAutoSaveMode(mode);
  },
  runDeployment: async () => {
    const projectId = get().agentConfiguration?.general.name ?? get().metadata?.name ?? "agent";
    const pipelineName = get().agentConfiguration?.deployment.pipeline ?? "dev";
    const logPath = get().projectPaths?.agentLog;
    set({
      pipeline: get().pipeline.map((stage) => ({ ...stage, status: "Running", logs: ["Started"] }))
    });
    const result = await getMeridianApi().pipelines.execute(projectId, pipelineName, logPath);
    if (!result.allowed) {
      set({
        pipeline: get().pipeline.map((stage) => ({ ...stage, status: "Failed", logs: [result.message ?? "Access Denied"] })),
        statusMessage: result.message ?? "Access Denied"
      });
      return;
    }
    const user = await getMeridianApi().auth.getCurrentUser();
    const currentConfig = get().agentConfiguration;
    if (user && currentConfig) {
      get().updateAgentConfiguration({
        ...currentConfig,
        deployedBy: user.displayName
      });
    }
    set({
      pipeline: result.stages,
      pipelineResults: { ...get().pipelineResults, [pipelineName]: result.stages },
      statusMessage: `Pipeline ${pipelineName} completed`
    });
  },
  loadConnectionRuntimeState: async () => {
    const agentRootPath = get().agentRootPath;
    if (!agentRootPath) {
      return;
    }

    const connectionsDir = get().projectPaths?.connectionsDir;
    const state = await getMeridianApi().projectConnections.loadState(agentRootPath);
    const merged = mergeConnectionRuntimeState(state.connections, get().fileContents, connectionsDir);
    set({ connectionRuntimeState: merged });

    if (JSON.stringify(merged) !== JSON.stringify(state.connections)) {
      void getMeridianApi().projectConnections.saveState(agentRootPath, { version: 1, connections: merged });
    }
  },
  getConnectionStatusForName: (name) => {
    return get().connectionRuntimeState[name]?.status ?? "never-tested";
  },
  openAddConnectionDialog: () => {
    set({
      connectionDialog: {
        mode: "add",
        draft: {
          name: "",
          type: "jira",
          url: "",
          authentication: { type: "oauth" },
          description: "",
          enabled: true
        }
      }
    });
  },
  openEditConnectionDialog: (connectionPath) => {
    const content = get().fileContents[connectionPath];
    if (!content) {
      return;
    }

    set({
      connectionDialog: {
        mode: "edit",
        connectionPath,
        draft: parseConnectionFile(content, connectionDisplayName(connectionPath.split("/").pop() ?? ""))
      }
    });
  },
  openConnectionTestDialog: (connectionPath) => {
    void get().testProjectConnectionByPath(connectionPath);
  },
  openConnectionLogsDialog: (connectionPath) => {
    const content = get().fileContents[connectionPath];
    if (!content) {
      return;
    }

    const draft = parseConnectionFile(content, connectionDisplayName(connectionPath.split("/").pop() ?? ""));
    set({
      connectionDialog: {
        mode: "logs",
        connectionPath,
        draft
      }
    });
  },
  closeConnectionDialog: () => set({ connectionDialog: null, connectionTestResult: null }),
  addProjectConnection: (connection) => {
    const connectionsDir = get().projectPaths?.connectionsDir;
    const agentRoot = get().agentRootPath;
    if (!connectionsDir || !agentRoot) {
      return;
    }

    const safeName = normalizeConnectionName(connection.name);
    if (!safeName) {
      return;
    }

    const path = `${connectionsDir}/${connectionFileName(safeName)}`;
    const normalized = { ...connection, name: safeName };
    const explorerItem: ExplorerItem = {
      id: `conn-${path}`,
      name: safeName,
      path,
      kind: "file",
      assetKind: "connection"
    };

    set({
      fileContents: { ...get().fileContents, [path]: serializeConnectionFile(normalized) },
      explorer: insertConnectionExplorerItem(get().explorer, connectionsDir, explorerItem),
      connectionRuntimeState: {
        ...get().connectionRuntimeState,
        [safeName]: { status: "never-tested", logs: [] }
      },
      statusMessage: `Added connection ${safeName}`
    });

    void getMeridianApi().projectConnections.saveState(agentRoot, {
      version: 1,
      connections: { ...get().connectionRuntimeState, [safeName]: { status: "never-tested", logs: [] } }
    });
  },
  saveProjectConnection: (connectionPath, connection) => {
    const agentRoot = get().agentRootPath;
    if (!agentRoot) {
      return;
    }

    set({
      fileContents: { ...get().fileContents, [connectionPath]: serializeConnectionFile(connection) },
      statusMessage: `Updated connection ${connection.name}`
    });
  },
  testProjectConnectionByPath: async (connectionPath) => {
    const agentRoot = get().agentRootPath;
    const content = get().fileContents[connectionPath];
    if (!agentRoot || !content) {
      return;
    }

    const draft = parseConnectionFile(content, connectionDisplayName(connectionPath.split("/").pop() ?? ""));
    const result = await getMeridianApi().projectConnections.test(agentRoot, draft);
    const state = await getMeridianApi().projectConnections.loadState(agentRoot);
    set({
      connectionTestResult: result,
      connectionRuntimeState: state.connections,
      connectionDialog: { mode: "test", connectionPath, draft },
      statusMessage: `Tested ${draft.name}: ${result.status}`
    });
  },
  duplicateProjectConnection: (connectionPath) => {
    const content = get().fileContents[connectionPath];
    if (!content) {
      return;
    }

    const source = parseConnectionFile(content, connectionDisplayName(connectionPath.split("/").pop() ?? ""));
    set({
      connectionDialog: {
        mode: "add",
        draft: { ...source, name: `${source.name}-copy` }
      }
    });
  },
  toggleProjectConnectionDisabled: (connectionPath) => {
    const content = get().fileContents[connectionPath];
    const agentRoot = get().agentRootPath;
    if (!content || !agentRoot) {
      return;
    }

    const connection = parseConnectionFile(content, connectionDisplayName(connectionPath.split("/").pop() ?? ""));
    const enabled = connection.enabled === false;
    const next = { ...connection, enabled: !enabled };
    get().saveProjectConnection(connectionPath, next);

    const status: ConnectionHealthStatus = next.enabled ? "never-tested" : "disabled";
    const runtime: Record<string, ConnectionRuntimeState> = {
      ...get().connectionRuntimeState,
      [next.name]: {
        ...(get().connectionRuntimeState[next.name] ?? { logs: [] }),
        status
      }
    };
    set({ connectionRuntimeState: runtime });
    void getMeridianApi().projectConnections.saveState(agentRoot, { version: 1, connections: runtime });
  },
  deleteProjectConnection: (connectionPath) => {
    const agentRoot = get().agentRootPath;
    const name = connectionDisplayName(connectionPath.split("/").pop() ?? "");
    if (!window.confirm(`Delete connection ${name}?`)) {
      return;
    }

    const fileContents = { ...get().fileContents };
    delete fileContents[connectionPath];
    const runtime = { ...get().connectionRuntimeState };
    delete runtime[name];

    set({
      fileContents,
      explorer: removeConnectionExplorerItem(get().explorer, connectionPath),
      connectionRuntimeState: runtime,
      tabs: get().tabs.filter((tab) => tab.path !== connectionPath),
      statusMessage: `Deleted connection ${name}`
    });

    if (agentRoot) {
      void getMeridianApi().projectConnections.saveState(agentRoot, { version: 1, connections: runtime });
    }
  },
  setTestResult: (result) => set({ testResult: result })
}));
