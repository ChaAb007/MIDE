import { useEffect, type MouseEvent as ReactMouseEvent } from "react";
import { Header } from "./components/Header";
import { ActivityRail } from "./components/ActivityRail";
import { ExplorerPanel } from "./components/ExplorerPanel";
import { ExtensionsView } from "./components/ExtensionsView";
import { AgentPropertiesDialog } from "./components/properties/AgentPropertiesDialog";
import { ConnectionDialogs } from "./components/connections/ConnectionDialogs";
import { Workspace } from "./components/Workspace";
import { InspectorFlyout } from "./components/InspectorFlyout";
import { BottomConsole } from "./components/BottomConsole";
import { SearchView } from "./components/SearchView";
import { NewAgentDialog } from "./components/NewAgentDialog";
import { StatusBar } from "./components/StatusBar";
import { getMeridianApi, useWorkspaceStore } from "./store/workspaceStore";

export default function App() {
  const initialize = useWorkspaceStore((state) => state.initialize);
  const layout = useWorkspaceStore((state) => state.layout);
  const tabs = useWorkspaceStore((state) => state.tabs);
  const pipeline = useWorkspaceStore((state) => state.pipeline);
  const handleMenuCommand = useWorkspaceStore((state) => state.handleMenuCommand);
  const setAutoSaveMode = useWorkspaceStore((state) => state.setAutoSaveMode);
  const setLayout = useWorkspaceStore((state) => state.setLayout);

  function startResize(kind: "explorer" | "inspector" | "bottom", origin: ReactMouseEvent): void {
    origin.preventDefault();
    const startX = origin.clientX;
    const startY = origin.clientY;
    const startExplorer = layout.explorerWidth;
    const startInspector = layout.propertiesWidth;
    const startBottom = layout.bottomHeight;

    function onMove(event: MouseEvent): void {
      if (kind === "explorer") {
        setLayout({ explorerWidth: Math.min(420, Math.max(180, startExplorer + event.clientX - startX)) });
      }

      if (kind === "inspector") {
        setLayout({ propertiesWidth: Math.min(520, Math.max(280, startInspector - (event.clientX - startX))) });
      }

      if (kind === "bottom") {
        setLayout({ bottomHeight: Math.min(340, Math.max(110, startBottom - (event.clientY - startY))) });
      }
    }

    function onUp(): void {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    const meridian = getMeridianApi();
    const removeCommandListener = meridian.desktop.onMenuCommand((command) => {
      void handleMenuCommand(command);
    });
    const removeAutoSaveListener = meridian.preferences.onAutoSaveModeChanged((mode) => {
      setAutoSaveMode(mode);
    });

    return () => {
      removeCommandListener();
      removeAutoSaveListener();
    };
  }, [handleMenuCommand, setAutoSaveMode]);

  useEffect(() => {
    void getMeridianApi().desktop.updateLifecycleState({
      hasUnsavedChanges: tabs.some((tab) => tab.dirty),
      hasRunningTests: false,
      hasActiveDeployments: pipeline.some((stage) => stage.status === "Running")
    });
  }, [tabs, pipeline]);

  return (
    <div className="app-shell">
      <Header />
      <div
        className="ide-body"
        style={{
          gridTemplateColumns: `96px ${layout.sidebarVisible ? `${layout.explorerWidth}px 4px` : ""} minmax(520px, 1fr) ${
            layout.rightPanelVisible ? `4px ${layout.propertiesWidth}px` : ""
          }`
        }}
      >
        <ActivityRail />
        {layout.sidebarVisible && (
          <aside className="explorer-shell" style={{ width: layout.explorerWidth }}>
            {layout.activity === "search" ? (
              <SearchView />
            ) : layout.activity === "extensions" ? (
              <ExtensionsView />
            ) : (
              <ExplorerPanel />
            )}
          </aside>
        )}
        {layout.sidebarVisible && <div className="resize-handle vertical" onMouseDown={(event) => startResize("explorer", event)} />}
        <main
          className="workspace-shell"
          style={{ gridTemplateRows: layout.bottomPanelVisible ? `1fr 4px ${layout.bottomHeight}px` : "1fr" }}
        >
          <Workspace />
          {layout.bottomPanelVisible && (
            <>
              <div className="resize-handle horizontal" onMouseDown={(event) => startResize("bottom", event)} />
              <BottomConsole />
            </>
          )}
        </main>
        {layout.rightPanelVisible && <div className="resize-handle vertical" onMouseDown={(event) => startResize("inspector", event)} />}
        {layout.rightPanelVisible && <InspectorFlyout />}
      </div>
      <NewAgentDialog />
      <AgentPropertiesDialog />
      <ConnectionDialogs />
      <StatusBar />
    </div>
  );
}
