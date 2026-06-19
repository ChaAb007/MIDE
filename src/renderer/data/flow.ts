import type { Edge, Node } from "@xyflow/react";
import type { AgentFlowNodeData } from "../../shared/types";

export type AgentFlowNode = Node<AgentFlowNodeData, "agentNode">;

export const emptyFlowNodes: AgentFlowNode[] = [
  {
    id: "start",
    type: "agentNode",
    position: { x: 80, y: 120 },
    data: { label: "Start", nodeType: "start", description: "Entry point" }
  },
  {
    id: "end",
    type: "agentNode",
    position: { x: 380, y: 120 },
    data: { label: "End", nodeType: "end", description: "Exit point" }
  }
];

export const emptyFlowEdges: Edge[] = [{ id: "e-start-end", source: "start", target: "end", animated: true }];
