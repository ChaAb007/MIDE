import { useEffect } from "react";
import { GripVertical, Pin, X } from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";
import { CodeEditor } from "./editor/CodeEditor";
import { FlowDesigner } from "./flow/FlowDesigner";

export function Workspace() {
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const setActiveTab = useWorkspaceStore((state) => state.setActiveTab);
  const closeTab = useWorkspaceStore((state) => state.closeTab);
  const openNewAgentDialog = useWorkspaceStore((state) => state.openNewAgentDialog);
  const fileContents = useWorkspaceStore((state) => state.fileContents);
  const updateEditorMetrics = useWorkspaceStore((state) => state.updateEditorMetrics);
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  useEffect(() => {
    if (!activeTab || activeTab.kind === "code" || activeTab.kind === "config" || activeTab.kind === "markdown") {
      return;
    }

    const value = fileContents[activeTab.path] ?? "";
    updateEditorMetrics({
      line: 1,
      column: 1,
      words: value.trim() ? value.trim().split(/\s+/).length : 0,
      characters: value.length,
      fileType: activeTab.kind.toUpperCase()
    });
  }, [activeTab, fileContents, updateEditorMetrics]);

  return (
    <section className="workspace">
      <div className="tab-strip">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab ${tab.id === activeTab?.id ? "active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
            draggable
          >
            <GripVertical size={12} />
            {tab.pinned && <Pin size={12} />}
            <span>{tab.title}</span>
            {tab.dirty && <span className="dirty-dot" />}
            <span
              className="tab-close"
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                closeTab(tab.id);
              }}
            >
              <X size={13} />
            </span>
          </button>
        ))}
      </div>
      <div className="workspace-content">
        {!activeTab ? (
          <div className="empty-workspace">
            <h2>No workspace open</h2>
            <p>Create a new Meridian agent or open an existing workspace to begin.</p>
            <button onClick={openNewAgentDialog}>New Agent</button>
          </div>
        ) : activeTab.kind === "flow" ? (
          <FlowDesigner />
        ) : (
          <CodeEditor tab={activeTab} />
        )}
      </div>
    </section>
  );
}
