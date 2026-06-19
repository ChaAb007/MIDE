import { X } from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";

export function InspectorFlyout() {
  const section = useWorkspaceStore((state) => state.layout.inspectorOpen);
  const width = useWorkspaceStore((state) => state.layout.propertiesWidth);
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const agentModel = useWorkspaceStore((state) => state.agentModel);
  const setInspector = useWorkspaceStore((state) => state.setInspector);
  const modelNode = agentModel?.nodes.find((node) => node.id === selectedNodeId);

  if (!section) {
    return null;
  }

  const title = section[0].toUpperCase() + section.slice(1);
  const data = modelNode
    ? {
        id: modelNode.id,
        label: modelNode.label,
        type: modelNode.type,
        implementationStatus: modelNode.implementationStatus,
        source: modelNode.source
      }
    : { message: "Select a flow node to inspect." };

  return (
    <aside className="inspector-flyout" style={{ width }}>
      <div className="flyout-header">
        <span>{title}</span>
        <button onClick={() => setInspector(null)} aria-label="Close inspector">
          <X size={15} />
        </button>
      </div>
      <div className="flyout-body">
        {section === "properties" && (
          <div className="form-grid compact">
            <label>
              Name
              <input value={"label" in data ? String(data.label ?? data.id) : ""} readOnly />
            </label>
            <label>
              Type
              <input value={"type" in data ? String(data.type) : "None"} readOnly />
            </label>
            <label>
              Implementation
              <input value={"implementationStatus" in data ? String(data.implementationStatus) : "Unknown"} readOnly />
            </label>
          </div>
        )}
        {section === "config" && <pre className="json-viewer">{JSON.stringify(data, null, 2)}</pre>}
        {section === "schema" && (
          <pre className="json-viewer">
            {JSON.stringify(
              {
                inputSchema: { type: "object", additionalProperties: true },
                outputSchema: { type: "object" },
                validationRules: ["broken connections", "missing methods", "duplicate node ids", "disconnected flow"]
              },
              null,
              2
            )}
          </pre>
        )}
      </div>
    </aside>
  );
}
