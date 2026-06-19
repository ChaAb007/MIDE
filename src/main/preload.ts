import { contextBridge, ipcRenderer } from "electron";
import type {
  AutoSaveMode,
  DesktopMenuCommand,
  EnvironmentName,
  LayoutPreferences,
  LifecycleState,
  MeridianApi
} from "../shared/types.js";

const api: MeridianApi = {
  layout: {
    load: () => ipcRenderer.invoke("layout:load"),
    save: (preferences: LayoutPreferences) => ipcRenderer.invoke("layout:save", preferences)
  },
  test: {
    run: (flowId: string, environment: EnvironmentName, input: string) =>
      ipcRenderer.invoke("test:run", flowId, environment, input)
  },
  deployment: {
    runPipeline: (projectId: string, pipelineName?: string, projectLogPath?: string) =>
      ipcRenderer.invoke("deployment:run-pipeline", projectId, pipelineName, projectLogPath)
  },
  plugins: {
    list: () => ipcRenderer.invoke("plugins:list")
  },
  preferences: {
    loadAutoSaveMode: () => ipcRenderer.invoke("preferences:auto-save:load"),
    saveAutoSaveMode: (mode: AutoSaveMode) => ipcRenderer.invoke("preferences:auto-save:save", mode),
    onAutoSaveModeChanged: (callback: (mode: AutoSaveMode) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, mode: AutoSaveMode) => callback(mode);
      ipcRenderer.on("preferences:auto-save-changed", listener);
      return () => {
        ipcRenderer.removeListener("preferences:auto-save-changed", listener);
      };
    }
  },
  desktop: {
    onMenuCommand: (callback: (command: DesktopMenuCommand) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, command: DesktopMenuCommand) => callback(command);
      ipcRenderer.on("desktop:menu-command", listener);
      return () => {
        ipcRenderer.removeListener("desktop:menu-command", listener);
      };
    },
    updateLifecycleState: (state: LifecycleState) => ipcRenderer.invoke("lifecycle:update", state),
    openPath: (projectPath: string) => ipcRenderer.invoke("desktop:open-path", projectPath)
  },
  connections: {
    list: () => ipcRenderer.invoke("connections:list"),
    save: (connection) => ipcRenderer.invoke("connections:save", connection),
    remove: (id) => ipcRenderer.invoke("connections:remove", id)
  },
  pipelines: {
    list: () => ipcRenderer.invoke("pipelines:list"),
    save: (pipeline) => ipcRenderer.invoke("pipelines:save", pipeline),
    execute: (projectId, pipelineName, projectLogPath) =>
      ipcRenderer.invoke("pipelines:execute", projectId, pipelineName, projectLogPath),
  },
  auth: {
    getCurrentUser: () => ipcRenderer.invoke("auth:current-user"),
    setProvider: (provider) => ipcRenderer.invoke("auth:set-provider", provider)
  },
  logging: {
    append: (projectLogPath, level, message) => ipcRenderer.invoke("logging:append", projectLogPath, level, message),
    captureRuntimeOutput: (projectLogPath, output, stream) =>
      ipcRenderer.invoke("logging:capture", projectLogPath, output, stream)
  },
  cli: {
    listCommands: () => ipcRenderer.invoke("cli:list")
  },
  projectConnections: {
    loadState: (agentRootPath: string) => ipcRenderer.invoke("project-connections:load-state", agentRootPath),
    saveState: (agentRootPath: string, state: unknown) =>
      ipcRenderer.invoke("project-connections:save-state", agentRootPath, state),
    test: (agentRootPath: string, connection: unknown) =>
      ipcRenderer.invoke("project-connections:test", agentRootPath, connection)
  }
};

contextBridge.exposeInMainWorld("meridian", api);
