import type { Edge, Node } from "@xyflow/react";
import type {
  AgentModel,
  AgentModelConnection,
  AgentModelNode,
  AgentNodeType,
  SyncProblem
} from "../../shared/types";

const agentStepRegex = /@agent_step\s*(?:\([^)]*\))?\s*\r?\n\s*def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g;

export function discoverAgentSteps(sourcePath: string, source: string): AgentModelNode[] {
  const nodes: AgentModelNode[] = [];
  let match: RegExpExecArray | null;

  while ((match = agentStepRegex.exec(source)) !== null) {
    const symbol = match[1];
    const line = source.slice(0, match.index).split(/\r?\n/).length + 1;

    nodes.push({
      id: symbol,
      label: symbol,
      type: "agent_step",
      source: {
        path: sourcePath,
        symbol,
        line
      },
      implementationStatus: "implemented"
    });
  }

  return nodes;
}

export function syncModelFromCode(model: AgentModel, sourcePath: string, source: string): AgentModel {
  const discovered = discoverAgentSteps(sourcePath, source);
  const existingById = new Map(model.nodes.map((node) => [node.id, node]));
  const discoveredById = new Map(discovered.map((node) => [node.id, node]));
  const nextNodes = model.nodes.map((node) => {
    if (node.type !== "agent_step") {
      return node;
    }

    const implementation = discoveredById.get(node.id);
    return implementation ? { ...node, source: implementation.source, implementationStatus: "implemented" as const } : {
      ...node,
      implementationStatus: "missing" as const
    };
  });

  const availableSteps = discovered
    .filter((node) => !existingById.has(node.id))
    .map((node) => ({ ...node, implementationStatus: "available" as const }));

  if (model.nodes.length === 0 && discovered.length > 0) {
    const nodes = [
      createSystemNode("start", "Start"),
      ...discovered,
      createSystemNode("end", "End")
    ];

    return {
      ...model,
      nodes,
      connections: createSequentialConnections(nodes),
      availableSteps: []
    };
  }

  return {
    ...model,
    nodes: nextNodes,
    availableSteps
  };
}

export function addAvailableStepToFlow(model: AgentModel, nodeId: string): AgentModel {
  const step = model.availableSteps.find((node) => node.id === nodeId);
  if (!step) {
    return model;
  }

  const endIndex = model.nodes.findIndex((node) => node.id === "end");
  const insertIndex = endIndex >= 0 ? endIndex : model.nodes.length;
  const nodes = [...model.nodes.slice(0, insertIndex), { ...step, implementationStatus: "implemented" as const }, ...model.nodes.slice(insertIndex)];

  return {
    ...model,
    nodes,
    connections: createSequentialConnections(nodes),
    availableSteps: model.availableSteps.filter((node) => node.id !== nodeId)
  };
}

export function reorderAgentStep(model: AgentModel, nodeId: string, direction: "up" | "down"): AgentModel {
  const stepNodes = model.nodes.filter((node) => node.type === "agent_step");
  const index = stepNodes.findIndex((node) => node.id === nodeId);
  const targetIndex = direction === "up" ? index - 1 : index + 1;

  if (index < 0 || targetIndex < 0 || targetIndex >= stepNodes.length) {
    return model;
  }

  const reordered = [...stepNodes];
  [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
  const nodes = [createSystemNode("start", "Start"), ...reordered, createSystemNode("end", "End")];

  return {
    ...model,
    nodes,
    connections: createSequentialConnections(nodes)
  };
}

export function createFlowDefinition(model: AgentModel): string {
  const workflowNodes = model.nodes.filter((node) => node.type === "agent_step");

  return `flow:
  name: main

nodes:
${workflowNodes.map((node) => `  - ${node.id}`).join("\n") || "  []"}

connections:
${model.connections
  .filter((connection) => connection.from !== "start" && connection.to !== "end")
  .map((connection) => `  - from: ${connection.from}\n    to: ${connection.to}`)
  .join("\n") || "  []"}
`;
}

export function createFlowReactNodes(model: AgentModel): Array<Node> {
  return model.nodes.map((node, index) => ({
    id: node.id,
    type: "agentNode",
    position: { x: 80 + index * 250, y: node.type === "agent_step" ? 120 : 130 },
    data: {
      label: node.label,
      nodeType: toFlowNodeType(node.type),
      description:
        node.implementationStatus === "missing"
          ? "Missing implementation in code"
          : node.source
            ? `${node.source.path}:${node.source.line}`
            : "System flow node"
    }
  }));
}

export function createFlowReactEdges(model: AgentModel): Edge[] {
  return model.connections.map((connection) => ({
    id: connection.id,
    source: connection.from,
    target: connection.to,
    label: connection.label,
    animated: true
  }));
}

export function validateAgentModel(model: AgentModel): SyncProblem[] {
  const problems: SyncProblem[] = [];
  const seen = new Set<string>();

  for (const node of model.nodes) {
    if (seen.has(node.id)) {
      problems.push({
        id: `duplicate-${node.id}`,
        severity: "error",
        source: "metadata",
        nodeId: node.id,
        message: `Duplicate node id: ${node.id}`
      });
    }

    seen.add(node.id);

    if (node.type === "agent_step" && node.implementationStatus === "missing") {
      problems.push({
        id: `missing-${node.id}`,
        severity: "warning",
        source: "code",
        nodeId: node.id,
        message: `Missing implementation for flow node: ${node.id}`
      });
    }
  }

  for (const connection of model.connections) {
    if (!seen.has(connection.from) || !seen.has(connection.to)) {
      problems.push({
        id: `broken-${connection.id}`,
        severity: "error",
        source: "flow",
        message: `Broken connection from ${connection.from} to ${connection.to}`
      });
    }
  }

  for (const node of model.nodes.filter((item) => item.type === "agent_step")) {
    const hasInbound = model.connections.some((connection) => connection.to === node.id);
    const hasOutbound = model.connections.some((connection) => connection.from === node.id);
    if (!hasInbound || !hasOutbound) {
      problems.push({
        id: `disconnected-${node.id}`,
        severity: "warning",
        source: "flow",
        nodeId: node.id,
        message: `Disconnected flow node: ${node.id}`
      });
    }
  }

  for (const step of model.availableSteps) {
    problems.push({
      id: `available-${step.id}`,
      severity: "suggestion",
      source: "code",
      nodeId: step.id,
      message: `New flow node available from code: ${step.id}`
    });
  }

  return problems;
}

export function createSequentialConnections(nodes: AgentModelNode[]): AgentModelConnection[] {
  return nodes.slice(0, -1).map((node, index) => ({
    id: `${node.id}-${nodes[index + 1].id}`,
    from: node.id,
    to: nodes[index + 1].id
  }));
}

export function createSystemNode(id: "start" | "end", label: string): AgentModelNode {
  return {
    id,
    label,
    type: id,
    implementationStatus: "implemented"
  };
}

function toFlowNodeType(type: AgentModelNode["type"]): AgentNodeType {
  const mapping: Record<AgentModelNode["type"], AgentNodeType> = {
    start: "start",
    input: "input",
    agent_step: "transformation",
    prompt: "prompt",
    validation: "validation",
    condition: "condition",
    transformation: "transformation",
    tool_call: "toolCall",
    model_call: "modelCall",
    agent_call: "agentCall",
    memory: "memory",
    approval: "approval",
    output: "output",
    end: "end",
    custom: "transformation"
  };

  return mapping[type];
}
