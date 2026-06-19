import type { AgentConfiguration, AgentMetadata, AgentType, PipelineStage } from "../../shared/types";
import { agentTypeLabel } from "../../shared/agentLifecycle";

export function defaultAgentConfiguration(
  metadata: AgentMetadata,
  capabilities: string[],
  logFileLocation = "logs/agent.log"
): AgentConfiguration {
  const now = new Date().toISOString();
  return {
    general: {
      name: metadata.name,
      description: metadata.description,
      version: metadata.version,
      type: metadata.agentType ?? "workflow",
      owner: metadata.owner,
      businessDomain: metadata.businessDomain,
      tags: metadata.tags
    },
    connections: {
      jira: { name: "jira-prod", url: "https://jira.example.com", authType: "oauth2" },
      meridian: { name: "meridian-prod", url: "https://platform.meridian.local" },
      llm: {
        name: "azure-gpt4",
        provider: "Azure OpenAI",
        model: "gpt-4",
        endpointUrl: "https://azure-openai.example.com"
      },
      custom: []
    },
    capabilities,
    cli: {
      pythonPath: "python",
      runtimeVersion: "3.11",
      buildCommands: "meridian build",
      packageCommands: "meridian package",
      customCommands: ""
    },
    deployment: {
      pipeline: "dev",
      target: "development",
      environment: "DEV",
      cluster: "meridian-dev",
      namespace: "agents",
      artifactSettings: "default"
    },
    logging: {
      logFileLocation,
      logLevel: "INFO",
      retentionPolicy: "30d",
      consoleCapture: true
    },
    metadata: {
      owner: metadata.owner,
      department: metadata.department,
      domain: metadata.businessDomain,
      createdDate: now,
      modifiedDate: now
    }
  };
}

export function agentConfigurationFromProject(
  metadata: AgentMetadata,
  capabilities: string[],
  pipeline = "dev",
  logFileLocation = "logs/agent.log"
): AgentConfiguration {
  const config = defaultAgentConfiguration(metadata, capabilities, logFileLocation);
  return {
    ...config,
    deployment: { ...config.deployment, pipeline }
  };
}

export function serializeAgentYml(config: AgentConfiguration): string {
  const tags = config.general.tags ?? config.capabilities;
  return `agent:
  name: ${config.general.name}
  version: ${config.general.version}
  type: ${agentTypeLabel(config.general.type)}
  description: ${config.general.description}
  owner: ${config.general.owner ?? config.metadata.owner ?? ""}
  businessDomain: ${config.general.businessDomain ?? config.metadata.domain ?? ""}

capabilities:
${config.capabilities.length > 0 ? config.capabilities.map((capability) => `  - ${capability}`).join("\n") : "  - automation"}

tags:
${tags.length > 0 ? tags.map((tag) => `  - ${tag}`).join("\n") : "  []"}
`;
}

export function serializeDeploymentYml(config: AgentConfiguration): string {
  const jira = config.connections.jira;
  const meridian = config.connections.meridian;
  const llm = config.connections.llm;

  return `connections:
  jira:
    connection: ${jira?.name ?? "jira-prod"}
    url: ${jira?.url ?? ""}
    authType: ${jira?.authType ?? "oauth2"}
  llm:
    connection: ${llm?.name ?? "azure-gpt4"}
    provider: ${llm?.provider ?? "Azure OpenAI"}
    model: ${llm?.model ?? "gpt-4"}
    endpointUrl: ${llm?.endpointUrl ?? ""}
  meridian:
    connection: ${meridian?.name ?? "meridian-prod"}
    url: ${meridian?.url ?? ""}

pipeline:
  ${config.deployment.pipeline}

deployment:
  target: ${config.deployment.target}
  environment: ${config.deployment.environment}
  cluster: ${config.deployment.cluster}
  namespace: ${config.deployment.namespace}
  artifacts: ${config.deployment.artifactSettings}

logging:
  file: ${config.logging.logFileLocation}
  level: ${config.logging.logLevel}
  retention: ${config.logging.retentionPolicy}
  consoleCapture: ${config.logging.consoleCapture}
`;
}

export function applyAgentConfiguration(
  fileContents: Record<string, string>,
  agentYmlPath: string,
  deploymentYmlPath: string,
  config: AgentConfiguration,
  meridianProjectPath?: string
): Record<string, string> {
  const next: Record<string, string> = {
    ...fileContents,
    [agentYmlPath]: serializeAgentYml(config),
    [deploymentYmlPath]: serializeDeploymentYml(config)
  };

  if (meridianProjectPath) {
    next[meridianProjectPath] = JSON.stringify(
      {
        name: config.general.name,
        type: agentTypeLabel(config.general.type),
        version: config.general.version,
        cli: config.cli,
        metadata: {
          ...config.metadata,
          createdBy: config.createdBy,
          modifiedBy: config.modifiedBy,
          testedBy: config.testedBy,
          deployedBy: config.deployedBy,
          registeredBy: config.registeredBy,
          registeredInMeridian: config.metadata.registeredInMeridian,
          registrationDate: config.metadata.registrationDate
        },
        updatedAt: new Date().toISOString()
      },
      null,
      2
    );
  }

  return next;
}

export function agentTypeFromLabel(label: string): AgentType {
  if (label.includes("tool")) return "tool";
  if (label.includes("rag")) return "rag";
  if (label.includes("conversational")) return "conversational";
  if (label.includes("custom")) return "custom";
  return "workflow";
}

function readYamlScalar(content: string, key: string): string {
  const match = content.match(new RegExp(`^\\s*${key}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim().replace(/^["']|["']$/g, "") ?? "";
}

function readYamlList(content: string, key: string): string[] {
  const section = content.match(new RegExp(`${key}:\\s*\\n((?:\\s+-\\s+.+\n?)*)`, "m"));
  if (!section?.[1]) {
    return [];
  }

  return section[1]
    .split("\n")
    .map((line) => line.replace(/^\s*-\s+/, "").trim())
    .filter(Boolean);
}

function readNestedScalar(content: string, section: string, key: string): string {
  const block = content.match(new RegExp(`${section}:\\s*\\n([\\s\\S]*?)(?:\\n\\S|$)`, "m"));
  if (!block?.[1]) {
    return "";
  }

  return readYamlScalar(block[1], key);
}

function readConnectionScalar(deploymentYml: string, connection: string, key: string): string {
  const connectionsBlock = deploymentYml.match(/connections:\s*\n([\s\S]*?)(?:\n(?:pipeline|deployment|logging):|$)/m);
  if (!connectionsBlock?.[1]) {
    return "";
  }

  return readNestedScalar(connectionsBlock[1], connection, key);
}

function readDeploymentBlockScalar(deploymentYml: string, key: string): string {
  const block = deploymentYml.match(/deployment:\s*\n([\s\S]*?)(?:\nlogging:|$)/m);
  if (!block?.[1]) {
    return "";
  }

  return readYamlScalar(block[1], key);
}

function readLoggingBlockScalar(deploymentYml: string, key: string): string {
  const block = deploymentYml.match(/logging:\s*\n([\s\S]*?)$/m);
  if (!block?.[1]) {
    return "";
  }

  return readYamlScalar(block[1], key);
}

function readPipelineName(deploymentYml: string): string {
  const match = deploymentYml.match(/^pipeline:\s*(?:\n\s*)?(\S+)/m);
  return match?.[1]?.trim() ?? "";
}

interface AuditLike {
  createdBy?: string;
  modifiedBy?: string;
  testedBy?: string;
  deployedBy?: string;
  registeredBy?: string;
}

export function parseAgentConfigurationFromFiles(
  agentYml: string,
  deploymentYml: string,
  meridianProjectJson?: string,
  fallback?: AgentConfiguration
): AgentConfiguration {
  const base =
    fallback ??
    defaultAgentConfiguration(
      {
        name: readYamlScalar(agentYml, "name") || "agent",
        description: readYamlScalar(agentYml, "description"),
        owner: readYamlScalar(agentYml, "owner"),
        department: "",
        businessDomain: readYamlScalar(agentYml, "businessDomain"),
        version: readYamlScalar(agentYml, "version") || "1.0.0",
        tags: readYamlList(agentYml, "tags"),
        environment: "DEV"
      },
      readYamlList(agentYml, "capabilities")
    );

  let meridianData: Record<string, unknown> = {};
  if (meridianProjectJson) {
    try {
      meridianData = JSON.parse(meridianProjectJson) as Record<string, unknown>;
    } catch {
      meridianData = {};
    }
  }

  const meridianMetadata = (meridianData.metadata ?? {}) as AgentConfiguration["metadata"] & AuditLike;
  const cliFromProject = meridianData.cli as AgentConfiguration["cli"] | undefined;

  return {
    ...base,
    general: {
      ...base.general,
      name: readYamlScalar(agentYml, "name") || base.general.name,
      description: readYamlScalar(agentYml, "description") || base.general.description,
      version: readYamlScalar(agentYml, "version") || base.general.version,
      type: agentTypeFromLabel(readYamlScalar(agentYml, "type") || agentTypeLabel(base.general.type)),
      owner: readYamlScalar(agentYml, "owner") || base.general.owner,
      businessDomain: readYamlScalar(agentYml, "businessDomain") || base.general.businessDomain,
      tags: readYamlList(agentYml, "tags").length > 0 ? readYamlList(agentYml, "tags") : base.general.tags
    },
    capabilities:
      readYamlList(agentYml, "capabilities").length > 0 ? readYamlList(agentYml, "capabilities") : base.capabilities,
    connections: {
      jira: {
        name: readConnectionScalar(deploymentYml, "jira", "connection") || base.connections.jira?.name,
        url: readConnectionScalar(deploymentYml, "jira", "url") || base.connections.jira?.url,
        authType: readConnectionScalar(deploymentYml, "jira", "authType") || base.connections.jira?.authType
      },
      meridian: {
        name: readConnectionScalar(deploymentYml, "meridian", "connection") || base.connections.meridian?.name,
        url: readConnectionScalar(deploymentYml, "meridian", "url") || base.connections.meridian?.url
      },
      llm: {
        name: readConnectionScalar(deploymentYml, "llm", "connection") || base.connections.llm?.name,
        provider: readConnectionScalar(deploymentYml, "llm", "provider") || base.connections.llm?.provider,
        model: readConnectionScalar(deploymentYml, "llm", "model") || base.connections.llm?.model,
        endpointUrl: readConnectionScalar(deploymentYml, "llm", "endpointUrl") || base.connections.llm?.endpointUrl
      },
      custom: base.connections.custom ?? []
    },
    deployment: {
      ...base.deployment,
      pipeline: readPipelineName(deploymentYml) || base.deployment.pipeline,
      target: readDeploymentBlockScalar(deploymentYml, "target") || base.deployment.target,
      environment: readDeploymentBlockScalar(deploymentYml, "environment") || base.deployment.environment,
      cluster: readDeploymentBlockScalar(deploymentYml, "cluster") || base.deployment.cluster,
      namespace: readDeploymentBlockScalar(deploymentYml, "namespace") || base.deployment.namespace,
      artifactSettings: readDeploymentBlockScalar(deploymentYml, "artifacts") || base.deployment.artifactSettings
    },
    logging: {
      logFileLocation: readLoggingBlockScalar(deploymentYml, "file") || base.logging.logFileLocation,
      logLevel: readLoggingBlockScalar(deploymentYml, "level") || base.logging.logLevel,
      retentionPolicy: readLoggingBlockScalar(deploymentYml, "retention") || base.logging.retentionPolicy,
      consoleCapture: readLoggingBlockScalar(deploymentYml, "consoleCapture") !== "false"
    },
    cli: cliFromProject ?? base.cli,
    metadata: {
      ...base.metadata,
      ...meridianMetadata,
      owner: readYamlScalar(agentYml, "owner") || meridianMetadata.owner || base.metadata.owner,
      domain: readYamlScalar(agentYml, "businessDomain") || meridianMetadata.domain || base.metadata.domain
    },
    createdBy: meridianMetadata.createdBy ?? base.createdBy,
    modifiedBy: meridianMetadata.modifiedBy ?? base.modifiedBy,
    testedBy: meridianMetadata.testedBy ?? base.testedBy,
    deployedBy: meridianMetadata.deployedBy ?? base.deployedBy,
    registeredBy: meridianMetadata.registeredBy ?? base.registeredBy
  };
}

export function buildDefaultPipelinePreview(
  pipelineName: string,
  registeredInMeridian?: string
): Array<{ name: PipelineStage["name"]; status: PipelineStage["status"] }> {
  const stages: PipelineStage["name"][] = ["Package", "Build", "Test", "Deploy", "Register"];
  return stages.map((name) => ({
    name,
    status:
      name === "Register" && !registeredInMeridian
        ? "Failed"
        : name === "Register" && registeredInMeridian
          ? "Success"
          : "Success"
  }));
}
