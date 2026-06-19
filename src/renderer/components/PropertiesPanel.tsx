import { useMemo, useState } from "react";
import { useWorkspaceStore } from "../store/workspaceStore";
import { TestPanel } from "./TestPanel";

export function PropertiesPanel() {
  const [tab, setTab] = useState<"properties" | "config" | "schema">("properties");
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const agentModel = useWorkspaceStore((state) => state.agentModel);
  const modelNode = useMemo(
    () => agentModel?.nodes.find((item) => item.id === selectedNodeId),
    [agentModel, selectedNodeId]
  );
  const data = modelNode
    ? {
        label: modelNode.label,
        nodeType: modelNode.type,
        description: modelNode.source ? `${modelNode.source.path}:${modelNode.source.line}` : modelNode.type
      }
    : undefined;

  return (
    <section className="panel properties-panel">
      <div className="panel-titlebar">
        <span>Inspector</span>
      </div>
      <div className="segmented-tabs">
        {(["properties", "config", "schema"] as const).map((item) => (
          <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="inspector-content">
        {!data && <div className="empty-panel">Select a node to inspect configuration.</div>}
        {data && tab === "properties" && (
          <div className="form-grid">
            <label>
              Name
              <input value={data.label} readOnly />
            </label>
            <label>
              Type
              <input value={data.nodeType} readOnly />
            </label>
            <label>
              Description
              <textarea value={data.description ?? ""} readOnly />
            </label>
          </div>
        )}
        {data && tab === "config" && (
          <pre className="json-viewer">
            {JSON.stringify(modelNode, null, 2)}
          </pre>
        )}
        {data && tab === "schema" && (
          <div className="schema-tools">
            <div className="schema-toolbar">
              <button>Import</button>
              <button>Export</button>
              <button>Validate</button>
            </div>
            <pre className="json-viewer">
              {JSON.stringify(
                {
                  inputSchema: { type: "object", additionalProperties: true },
                  outputSchema: { type: "object" },
                  validationRules: ["required fields", "type checks", "enterprise policy"]
                },
                null,
                2
              )}
            </pre>
          </div>
        )}
      </div>
      <TestPanel />
    </section>
  );
}
