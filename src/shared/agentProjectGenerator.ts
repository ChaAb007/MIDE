import { serializeConnectionFile } from "./connectionFileFormat.js";
import type {
  AgentMetadata,
  AgentModel,
  AgentModelConnection,
  AgentModelNode,
  ExplorerItem,
  WorkspaceTab
} from "./types.js";
import type { GeneratedAgentProject, NewAgentInput } from "./agentLifecycle.js";
import { agentTypeLabel, normalizeAgentName } from "./agentLifecycle.js";

function createSystemNode(id: "start" | "end", label: string): AgentModelNode {
  return { id, label, type: id, implementationStatus: "implemented" };
}

function createSequentialConnections(nodes: AgentModelNode[]): AgentModelConnection[] {
  return nodes.slice(0, -1).map((node, index) => ({
    id: `${node.id}-${nodes[index + 1].id}`,
    from: node.id,
    to: nodes[index + 1].id
  }));
}

function createFlowDefinition(model: AgentModel): string {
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

function workflowSteps(mainPath: string): AgentModelNode[] {
  return ["validate_ticket", "create_ticket"].map((id, index) => ({
    id,
    label: id,
    type: "agent_step" as const,
    source: { path: mainPath, symbol: id, line: 8 + index * 6 },
    implementationStatus: "implemented" as const
  }));
}

const starterConnections = [
  {
    name: "jira-prod",
    type: "jira" as const,
    url: "https://company.atlassian.net",
    auth: "oauth" as const,
    description: "Production Jira Instance"
  },
  {
    name: "azure-gpt4",
    type: "llm" as const,
    url: "https://company.openai.azure.com",
    auth: "api-key" as const,
    description: "Azure OpenAI GPT-4 deployment"
  }
];

export function generateAgentProject(input: NewAgentInput): GeneratedAgentProject & {
  metadata: AgentMetadata;
  explorer: ExplorerItem[];
  tabs: WorkspaceTab[];
} {
  const name = normalizeAgentName(input.name);
  const description = input.description.trim();
  const capabilities = input.capabilities.map((capability) => capability.trim()).filter(Boolean);
  const rootPath = `/workspace/${name}`;
  const paths = {
    mainPy: `${rootPath}/main.py`,
    agentYml: `${rootPath}/agent.yml`,
    deploymentYml: `${rootPath}/deployment.yml`,
    connectionsDir: `${rootPath}/connections`,
    mainFlow: `${rootPath}/flows/main.flow`,
    readme: `${rootPath}/README.md`,
    testAgent: `${rootPath}/tests/test_agent.py`,
    agentLog: `${rootPath}/logs/agent.log`,
    meridianProject: `${rootPath}/.meridian/project.json`,
    meridianWorkspace: `${rootPath}/.meridian/workspace.json`,
    connectionState: `${rootPath}/.meridian/connection-state.json`
  };

  const connectionFiles = starterConnections.map((connection) => ({
    fileName: `${connection.name}.conn`,
    path: `${paths.connectionsDir}/${connection.name}.conn`,
    content: serializeConnectionFile({
      name: connection.name,
      type: connection.type,
      url: connection.url,
      authentication: { type: connection.auth },
      description: connection.description,
      enabled: true
    })
  }));

  const stepNodes = input.agentType === "workflow" ? workflowSteps(paths.mainPy) : [];
  const modelNodes = [createSystemNode("start", "Start"), ...stepNodes, createSystemNode("end", "End")];
  const agentModel = {
    id: name,
    name,
    type: input.agentType,
    description,
    capabilities,
    mainSourcePath: paths.mainPy,
    mainFlowPath: paths.mainFlow,
    nodes: modelNodes,
    connections: createSequentialConnections(modelNodes),
    availableSteps: []
  };

  const mainPyBody =
    input.agentType === "workflow"
      ? `from meridian import agent_step
from meridian.runtime import Connections

# Connections.get("jira-prod") loads connections/jira-prod.conn at runtime.
# jira = Connections.get("jira-prod")
# ticket = jira.create_ticket(...)


def main():
    pass


@agent_step
def validate_ticket():
    pass


@agent_step
def create_ticket():
    pass


if __name__ == "__main__":
    main()
`
      : `from meridian.runtime import Connections

def main():
    pass


if __name__ == "__main__":
    main()
`;

  const fileContents: Record<string, string> = {
    [paths.mainPy]: mainPyBody,
    [paths.agentYml]: `agent:
  name: ${name}
  version: 1.0.0
  type: ${agentTypeLabel(input.agentType)}
  description: ${description || "New Meridian agent"}

capabilities:
${capabilities.length > 0 ? capabilities.map((capability) => `  - ${capability}`).join("\n") : "  - automation"}
`,
    [paths.deploymentYml]: `connections:
  jira:
    connection: jira-prod
  llm:
    connection: azure-gpt4

pipeline:
  dev
`,
    [paths.mainFlow]: createFlowDefinition(agentModel),
    [paths.readme]: `# ${name}

${description || "New Meridian agent."}

## Connections

Project integrations live in \`connections/*.conn\`.

## Capabilities

${capabilities.length > 0 ? capabilities.map((capability) => `- ${capability}`).join("\n") : "- automation"}

## Version

1.0.0
`,
    [paths.testAgent]: `def test_agent_starts():
    assert True
`,
    [paths.agentLog]: "",
    [paths.meridianProject]: JSON.stringify(
      {
        name,
        type: agentTypeLabel(input.agentType),
        version: "1.0.0",
        createdAt: new Date().toISOString(),
        ide: "Meridian Studio"
      },
      null,
      2
    ),
    [paths.meridianWorkspace]: JSON.stringify(
      {
        workspace: name,
        flowPath: "flows/main.flow",
        sourcePath: "main.py",
        connectionsDir: "connections",
        cacheDir: ".meridian/cache",
        buildDir: ".meridian/build"
      },
      null,
      2
    ),
    ...Object.fromEntries(connectionFiles.map((file) => [file.path, file.content]))
  };

  const explorer: ExplorerItem[] = [
    {
      id: "workspace",
      name: "workspace",
      path: "/workspace",
      kind: "folder",
      children: [
        {
          id: name,
          name,
          path: rootPath,
          kind: "folder",
          children: [
            { id: `${name}-main`, name: "main.py", path: paths.mainPy, kind: "file" },
            { id: `${name}-agent-yml`, name: "agent.yml", path: paths.agentYml, kind: "file" },
            { id: `${name}-deployment-yml`, name: "deployment.yml", path: paths.deploymentYml, kind: "file" },
            {
              id: `${name}-connections`,
              name: "connections",
              path: paths.connectionsDir,
              kind: "folder",
              children: connectionFiles.map((file) => ({
                id: `${name}-conn-${file.fileName}`,
                name: file.fileName.replace(/\.conn$/, ""),
                path: file.path,
                kind: "file" as const,
                assetKind: "connection" as const
              }))
            },
            {
              id: `${name}-flows`,
              name: "flows",
              path: `${rootPath}/flows`,
              kind: "folder",
              children: [{ id: `${name}-main-flow`, name: "main.flow", path: paths.mainFlow, kind: "file" }]
            },
            { id: `${name}-resources`, name: "resources", path: `${rootPath}/resources`, kind: "folder", children: [] },
            {
              id: `${name}-tests`,
              name: "tests",
              path: `${rootPath}/tests`,
              kind: "folder",
              children: [{ id: `${name}-test-agent`, name: "test_agent.py", path: paths.testAgent, kind: "file" }]
            },
            {
              id: `${name}-logs`,
              name: "logs",
              path: `${rootPath}/logs`,
              kind: "folder",
              children: [{ id: `${name}-agent-log`, name: "agent.log", path: paths.agentLog, kind: "file" }]
            },
            {
              id: `${name}-meridian`,
              name: ".meridian",
              path: `${rootPath}/.meridian`,
              kind: "folder",
              children: [
                { id: `${name}-project-json`, name: "project.json", path: paths.meridianProject, kind: "file" },
                { id: `${name}-workspace-json`, name: "workspace.json", path: paths.meridianWorkspace, kind: "file" },
                { id: `${name}-cache`, name: "cache", path: `${rootPath}/.meridian/cache`, kind: "folder", children: [] },
                { id: `${name}-build`, name: "build", path: `${rootPath}/.meridian/build`, kind: "folder", children: [] }
              ]
            },
            { id: `${name}-readme`, name: "README.md", path: paths.readme, kind: "file" }
          ]
        }
      ]
    }
  ];

  const tabs: WorkspaceTab[] = [
    { id: `${name}-agent-yml`, title: "agent.yml", path: paths.agentYml, kind: "config", language: "yaml", dirty: true },
    { id: `${name}-main-flow`, title: "main.flow", path: paths.mainFlow, kind: "flow", dirty: true },
    { id: `${name}-main`, title: "main.py", path: paths.mainPy, kind: "code", language: "python", dirty: true }
  ];

  const metadata: AgentMetadata = {
    name,
    description,
    owner: "Platform Engineering",
    department: "Platform Engineering",
    businessDomain: "Agent Automation",
    version: "1.0.0",
    tags: capabilities,
    environment: "DEV",
    agentType: input.agentType
  };

  return {
    rootPath,
    paths,
    fileContents,
    agentModel,
    metadata,
    explorer,
    tabs
  };
}
