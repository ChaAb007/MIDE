import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { AgentFlowNode } from "../../data/flow";
import { useWorkspaceStore } from "../../store/workspaceStore";

export function AgentNode({ id, data, selected }: NodeProps<AgentFlowNode>) {
  const setSelectedNode = useWorkspaceStore((state) => state.setSelectedNode);

  return (
    <button
      className={`agent-node agent-node-${data.nodeType} ${selected ? "selected" : ""}`}
      onClick={() => setSelectedNode(id)}
    >
      <Handle type="target" position={Position.Left} />
      <div className="node-type">{data.nodeType}</div>
      <div className="node-label">{data.label}</div>
      {data.tool && <div className="node-meta">Tool: {data.tool}</div>}
      {data.model && <div className="node-meta">Model: {data.model}</div>}
      <Handle type="source" position={Position.Right} />
    </button>
  );
}
