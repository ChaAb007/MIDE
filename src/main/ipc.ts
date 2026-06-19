import { BrowserWindow, ipcMain, shell } from "electron";
import path from "node:path";
import { app } from "electron";
import type {
  AutoSaveMode,
  ConnectionDefinition,
  EnvironmentName,
  LayoutPreferences,
  LifecycleState,
  PipelineDefinition
} from "../shared/types.js";
import { getCurrentUser, setAuthProvider } from "./authService.js";
import { listCliCommands } from "./cliFoundation.js";
import { listConnections, removeConnection, saveConnection } from "./connectionsService.js";
import { readSetting, writeSetting } from "./database.js";
import { appendProjectLog, captureRuntimeOutput } from "./loggingService.js";
import { updateLifecycleState } from "./lifecycle.js";
import { loadConnectionState, saveConnectionState, upsertConnectionRuntimeState } from "./connectionStateService.js";
import { testProjectConnection } from "./connectionTestService.js";
import { executePipeline, listPipelines, savePipeline } from "./pipelinesService.js";
import { listPlugins, runLocalFlowTest } from "./services.js";

function resolveProjectPath(projectPath: string): string {
  if (path.isAbsolute(projectPath)) {
    return projectPath;
  }

  return path.join(app.getPath("userData"), "projects", projectPath.replace(/^\/+/, "").replace(/\//g, path.sep));
}

export function registerIpcHandlers(): void {
  ipcMain.handle("layout:load", () => readSetting<LayoutPreferences>("layout"));
  ipcMain.handle("layout:save", (_event, preferences: LayoutPreferences) => {
    writeSetting("layout", preferences);
  });

  ipcMain.handle("test:run", (_event, flowId: string, environment: EnvironmentName, input: string) =>
    runLocalFlowTest(flowId, environment, input)
  );

  ipcMain.handle("deployment:run-pipeline", async (_event, projectId: string, pipelineName = "dev", projectLogPath?: string) => {
    const result = await executePipeline(projectId, pipelineName, projectLogPath);
    return result.stages;
  });

  ipcMain.handle("connections:list", () => listConnections());
  ipcMain.handle("connections:save", (_event, connection: ConnectionDefinition) => {
    saveConnection(connection);
  });
  ipcMain.handle("connections:remove", (_event, id: string) => {
    removeConnection(id);
  });

  ipcMain.handle("pipelines:list", () => listPipelines());
  ipcMain.handle("pipelines:save", (_event, pipeline: PipelineDefinition) => {
    savePipeline(pipeline);
  });
  ipcMain.handle("pipelines:execute", (_event, projectId: string, pipelineName: string, projectLogPath?: string) =>
    executePipeline(projectId, pipelineName, projectLogPath)
  );

  ipcMain.handle("auth:current-user", () => getCurrentUser());
  ipcMain.handle("auth:set-provider", (_event, provider: Parameters<typeof setAuthProvider>[0]) => {
    setAuthProvider(provider);
  });

  ipcMain.handle("logging:append", (_event, projectLogPath: string, level: string, message: string) => {
    appendProjectLog(projectLogPath, level, message);
  });
  ipcMain.handle("logging:capture", (_event, projectLogPath: string, output: string, stream: "stdout" | "stderr") => {
    captureRuntimeOutput(projectLogPath, output, stream);
  });

  ipcMain.handle("cli:list", () => listCliCommands());

  ipcMain.handle("plugins:list", () => listPlugins());

  ipcMain.handle("preferences:auto-save:load", () => readSetting<AutoSaveMode>("autoSaveMode") ?? "afterDelay");
  ipcMain.handle("preferences:auto-save:save", (_event, mode: AutoSaveMode) => {
    writeSetting("autoSaveMode", mode);
  });

  ipcMain.handle("lifecycle:update", (event, state: LifecycleState) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window) {
      updateLifecycleState(window.id, state);
    }
  });

  ipcMain.handle("project-connections:load-state", (_event, agentRootPath: string) => loadConnectionState(agentRootPath));

  ipcMain.handle("project-connections:save-state", (_event, agentRootPath: string, state: Parameters<typeof saveConnectionState>[1]) => {
    saveConnectionState(agentRootPath, state);
  });

  ipcMain.handle(
    "project-connections:test",
    async (_event, agentRootPath: string, connection: Parameters<typeof testProjectConnection>[0]) => {
      const result = await testProjectConnection(connection);
      const logEntry = {
        timestamp: new Date().toISOString(),
        level: result.status === "connected" ? ("success" as const) : ("error" as const),
        message: result.status === "connected" ? "Connected" : "Connection test failed",
        operation: "test-connection",
        durationMs: result.latencyMs
      };
      upsertConnectionRuntimeState(agentRootPath, connection.name, {
        status: result.status,
        lastTestedAt: result.timestamp,
        latencyMs: result.latencyMs,
        lastResponse: result.response,
        logs: [...(loadConnectionState(agentRootPath).connections[connection.name]?.logs ?? []), logEntry]
      });
      return result;
    }
  );

  ipcMain.handle("desktop:open-path", async (_event, projectPath: string) => {
    const resolved = resolveProjectPath(projectPath);
    await shell.openPath(path.dirname(resolved));
  });
}
