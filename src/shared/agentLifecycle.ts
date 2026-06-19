import type { AgentModel, AgentType } from "./types.js";

export interface NewAgentInput {
  name: string;
  agentType: AgentType;
  description: string;
  capabilities: string[];
}

export interface GeneratedAgentProject {
  rootPath: string;
  paths: {
    mainPy: string;
    agentYml: string;
    deploymentYml: string;
    connectionsDir: string;
    mainFlow: string;
    readme: string;
    testAgent: string;
    agentLog: string;
    meridianProject: string;
    meridianWorkspace: string;
    connectionState: string;
  };
  fileContents: Record<string, string>;
  agentModel: AgentModel;
}

export function agentTypeLabel(type: AgentType): string {
  const labels: Record<AgentType, string> = {
    workflow: "workflow-agent",
    tool: "tool-agent",
    rag: "rag-agent",
    conversational: "conversational-agent",
    custom: "custom-agent"
  };
  return labels[type];
}

export function normalizeAgentName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");
}
