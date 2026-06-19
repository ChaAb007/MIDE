import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactElement } from "react";
import { CheckCircle2, Circle, X } from "lucide-react";
import type {
  AgentConfiguration,
  AgentType,
  PipelineDefinition,
  PipelineStage,
  PropertiesSection
} from "../../../shared/types";
import { CONNECTION_STATUS_ICON, PROJECT_CONNECTION_TYPE_LABELS } from "../../../shared/connectionTypes";
import { connectionDisplayName, parseConnectionFile } from "../../../shared/connectionFileFormat";
import { getMeridianApi, useWorkspaceStore } from "../../store/workspaceStore";
import { buildDefaultPipelinePreview } from "../../services/agentConfigSync";

const SECTIONS: Array<{ id: PropertiesSection; label: string }> = [
  { id: "agent", label: "Agent" },
  { id: "connections", label: "Connections" },
  { id: "cli", label: "CLI" },
  { id: "pipelines", label: "Pipelines" },
  { id: "metadata", label: "Metadata" },
  { id: "capabilities", label: "Capabilities" },
  { id: "deployment", label: "Deployment" },
  { id: "logging", label: "Logging" }
];

const DEFAULT_DIALOG_SIZE = { width: 860, height: 580 };
const MIN_DIALOG_SIZE = { width: 640, height: 420 };

function loadDialogSize(): { width: number; height: number } {
  try {
    const saved = localStorage.getItem("meridian.propertiesDialog");
    return saved ? (JSON.parse(saved) as { width: number; height: number }) : DEFAULT_DIALOG_SIZE;
  } catch {
    return DEFAULT_DIALOG_SIZE;
  }
}

function saveDialogSize(size: { width: number; height: number }): void {
  localStorage.setItem("meridian.propertiesDialog", JSON.stringify(size));
}

function stageIcon(status: PipelineStage["status"] | "pending"): ReactElement {
  if (status === "Success") {
    return <CheckCircle2 size={14} className="stage-success" />;
  }

  if (status === "Failed") {
    return <Circle size={14} className="stage-failed" />;
  }

  return <Circle size={14} className="stage-pending" />;
}

interface SectionProps {
  configuration: AgentConfiguration;
  onChange: (configuration: AgentConfiguration) => void;
  pipelines: PipelineDefinition[];
  pipelineResults: Record<string, PipelineStage[]>;
}

function AgentSection({ configuration, onChange }: SectionProps) {
  return (
    <div className="properties-form">
      <label>
        Agent Name
        <input
          value={configuration.general.name}
          onChange={(event) =>
            onChange({ ...configuration, general: { ...configuration.general, name: event.target.value } })
          }
        />
      </label>
      <label>
        Description
        <textarea
          value={configuration.general.description}
          onChange={(event) =>
            onChange({ ...configuration, general: { ...configuration.general, description: event.target.value } })
          }
        />
      </label>
      <label>
        Agent Type
        <select
          value={configuration.general.type}
          onChange={(event) =>
            onChange({
              ...configuration,
              general: { ...configuration.general, type: event.target.value as AgentType }
            })
          }
        >
          <option value="workflow">Workflow Agent</option>
          <option value="tool">Tool Agent</option>
          <option value="rag">RAG Agent</option>
          <option value="conversational">Conversational Agent</option>
          <option value="custom">Custom Agent</option>
        </select>
      </label>
      <label>
        Version
        <input
          value={configuration.general.version}
          onChange={(event) =>
            onChange({ ...configuration, general: { ...configuration.general, version: event.target.value } })
          }
        />
      </label>
      <label>
        Owner
        <input
          value={configuration.general.owner ?? ""}
          onChange={(event) =>
            onChange({ ...configuration, general: { ...configuration.general, owner: event.target.value } })
          }
        />
      </label>
      <label>
        Business Domain
        <input
          value={configuration.general.businessDomain ?? ""}
          onChange={(event) =>
            onChange({
              ...configuration,
              general: { ...configuration.general, businessDomain: event.target.value }
            })
          }
        />
      </label>
      <label>
        Tags
        <input
          value={(configuration.general.tags ?? []).join(", ")}
          onChange={(event) =>
            onChange({
              ...configuration,
              general: {
                ...configuration.general,
                tags: event.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean)
              }
            })
          }
        />
      </label>
    </div>
  );
}

function ConnectionsSection({ configuration, onChange }: Pick<SectionProps, "configuration" | "onChange">) {
  const fileContents = useWorkspaceStore((state) => state.fileContents);
  const projectPaths = useWorkspaceStore((state) => state.projectPaths);
  const getConnectionStatusForName = useWorkspaceStore((state) => state.getConnectionStatusForName);

  const projectConnections = useMemo(() => {
    if (!projectPaths?.connectionsDir) {
      return [];
    }

    return Object.entries(fileContents)
      .filter(([path]) => path.startsWith(`${projectPaths.connectionsDir}/`) && path.endsWith(".conn"))
      .map(([path, content]) => {
        const name = connectionDisplayName(path.split("/").pop() ?? "");
        const connection = parseConnectionFile(content, name);
        return {
          ...connection,
          status: getConnectionStatusForName(name)
        };
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [fileContents, getConnectionStatusForName, projectPaths?.connectionsDir]);

  const jira = configuration.connections.jira ?? {};
  const llm = configuration.connections.llm ?? {};

  return (
    <div className="properties-form">
      <p>
        Project integrations are managed in the Explorer under <code>connections/</code>. Right-click the folder or a
        connection to add, edit, test, or remove assets.
      </p>

      <strong>Project Connections</strong>
      {projectConnections.length === 0 ? (
        <p>No connection assets found. Add connections from the Explorer.</p>
      ) : (
        projectConnections.map((connection) => (
          <div className="properties-inline-row" key={connection.name}>
            <span>
              {CONNECTION_STATUS_ICON[connection.status]} {connection.name} —{" "}
              {PROJECT_CONNECTION_TYPE_LABELS[connection.type]}
            </span>
            <span>{connection.url}</span>
          </div>
        ))
      )}

      <strong>Deployment Bindings</strong>
      <label>
        Jira Connection Asset
        <select
          value={jira.name ?? ""}
          onChange={(event) =>
            onChange({
              ...configuration,
              connections: { ...configuration.connections, jira: { ...jira, name: event.target.value } }
            })
          }
        >
          <option value="">None</option>
          {projectConnections
            .filter((connection) => connection.type === "jira")
            .map((connection) => (
              <option key={connection.name} value={connection.name}>
                {connection.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        LLM Connection Asset
        <select
          value={llm.name ?? ""}
          onChange={(event) =>
            onChange({
              ...configuration,
              connections: { ...configuration.connections, llm: { ...llm, name: event.target.value } }
            })
          }
        >
          <option value="">None</option>
          {projectConnections
            .filter((connection) => connection.type === "llm")
            .map((connection) => (
              <option key={connection.name} value={connection.name}>
                {connection.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}

function CliSection({ configuration, onChange }: SectionProps) {
  return (
    <div className="properties-form">
      <label>
        Python Path
        <input
          value={configuration.cli.pythonPath}
          onChange={(event) =>
            onChange({ ...configuration, cli: { ...configuration.cli, pythonPath: event.target.value } })
          }
        />
      </label>
      <label>
        Runtime Version
        <input
          value={configuration.cli.runtimeVersion}
          onChange={(event) =>
            onChange({ ...configuration, cli: { ...configuration.cli, runtimeVersion: event.target.value } })
          }
        />
      </label>
      <label>
        Build Commands
        <textarea
          value={configuration.cli.buildCommands}
          onChange={(event) =>
            onChange({ ...configuration, cli: { ...configuration.cli, buildCommands: event.target.value } })
          }
        />
      </label>
      <label>
        Package Commands
        <textarea
          value={configuration.cli.packageCommands}
          onChange={(event) =>
            onChange({ ...configuration, cli: { ...configuration.cli, packageCommands: event.target.value } })
          }
        />
      </label>
      <label>
        Custom Commands
        <textarea
          value={configuration.cli.customCommands}
          onChange={(event) =>
            onChange({ ...configuration, cli: { ...configuration.cli, customCommands: event.target.value } })
          }
        />
      </label>
      <p className="properties-note">Future support: Custom Build Plugins</p>
    </div>
  );
}

function PipelinesSection({ configuration, onChange, pipelines, pipelineResults }: SectionProps) {
  return (
    <div className="properties-form">
      {pipelines.map((pipeline) => {
        const active = configuration.deployment.pipeline === pipeline.name;
        const storedStages = pipelineResults[pipeline.name];
        const previewStages = buildDefaultPipelinePreview(
          pipeline.name,
          configuration.metadata.registeredInMeridian
        );
        const stages = (storedStages ?? previewStages).map((stage) => ({
          name: stage.name,
          status: stage.status
        }));

        return (
          <div className={`pipeline-card ${active ? "active" : ""}`} key={pipeline.id}>
            <div className="pipeline-card-header">
              <strong>{pipeline.name.toUpperCase()}</strong>
              <button
                onClick={() =>
                  onChange({
                    ...configuration,
                    deployment: { ...configuration.deployment, pipeline: pipeline.name }
                  })
                }
              >
                {active ? "Selected" : "Select"}
              </button>
            </div>
            <span>Target: {pipeline.deploymentTarget}</span>
            <div className="pipeline-stage-list">
              {stages.map((stage) => (
                <div className="pipeline-stage-row" key={`${pipeline.id}-${stage.name}`}>
                  {stageIcon(stage.status === "Queued" || stage.status === "Running" ? "pending" : stage.status)}
                  <span>{stage.name}</span>
                  <span>{stage.status === "Success" ? "✓" : stage.status === "Failed" ? "✗" : "○"}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MetadataSection({ configuration }: SectionProps) {
  return (
    <div className="properties-form readonly">
      <label>
        Created By
        <input readOnly value={configuration.createdBy ?? "—"} />
      </label>
      <label>
        Created Date
        <input readOnly value={configuration.metadata.createdDate ?? "—"} />
      </label>
      <label>
        Last Modified By
        <input readOnly value={configuration.modifiedBy ?? "—"} />
      </label>
      <label>
        Last Modified Date
        <input readOnly value={configuration.metadata.modifiedDate ?? "—"} />
      </label>
      <label>
        Registered In Meridian
        <input readOnly value={configuration.metadata.registeredInMeridian ?? "—"} />
      </label>
      <label>
        Registration Date
        <input readOnly value={configuration.metadata.registrationDate ?? "—"} />
      </label>
      <label>
        Owner
        <input readOnly value={configuration.metadata.owner ?? configuration.general.owner ?? "—"} />
      </label>
      <label>
        Department
        <input readOnly value={configuration.metadata.department ?? "—"} />
      </label>
    </div>
  );
}

function CapabilitiesSection({ configuration, onChange }: SectionProps) {
  const [capabilityInput, setCapabilityInput] = useState("");

  function addCapability(): void {
    const value = capabilityInput.trim();
    if (value && !configuration.capabilities.includes(value)) {
      onChange({ ...configuration, capabilities: [...configuration.capabilities, value] });
    }
    setCapabilityInput("");
  }

  return (
    <div className="properties-form">
      <label>
        Capability Tags
        <div className="tag-editor">
          <input
            value={capabilityInput}
            placeholder="Ticket Creation, Workflow Automation"
            onChange={(event) => setCapabilityInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                addCapability();
              }
            }}
          />
          <button type="button" onClick={addCapability}>
            Add
          </button>
        </div>
      </label>
      <div className="tag-list">
        {configuration.capabilities.map((capability) => (
          <button
            key={capability}
            onClick={() =>
              onChange({
                ...configuration,
                capabilities: configuration.capabilities.filter((item) => item !== capability)
              })
            }
          >
            {capability}
          </button>
        ))}
      </div>
    </div>
  );
}

function DeploymentSection({ configuration, onChange }: SectionProps) {
  return (
    <div className="properties-form">
      <label>
        Deployment Target
        <input
          value={configuration.deployment.target}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, target: event.target.value }
            })
          }
        />
      </label>
      <label>
        Environment
        <select
          value={configuration.deployment.environment}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, environment: event.target.value }
            })
          }
        >
          <option>DEV</option>
          <option>QA</option>
          <option>UAT</option>
          <option>PROD</option>
        </select>
      </label>
      <label>
        Cluster
        <input
          value={configuration.deployment.cluster}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, cluster: event.target.value }
            })
          }
        />
      </label>
      <label>
        Namespace
        <input
          value={configuration.deployment.namespace}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, namespace: event.target.value }
            })
          }
        />
      </label>
      <label>
        Artifact Settings
        <textarea
          value={configuration.deployment.artifactSettings}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, artifactSettings: event.target.value }
            })
          }
        />
      </label>
      <label>
        Active Pipeline
        <select
          value={configuration.deployment.pipeline}
          onChange={(event) =>
            onChange({
              ...configuration,
              deployment: { ...configuration.deployment, pipeline: event.target.value }
            })
          }
        >
          <option value="dev">dev</option>
          <option value="qa">qa</option>
          <option value="prod">prod</option>
        </select>
      </label>
    </div>
  );
}

function LoggingSection({ configuration, onChange }: SectionProps) {
  return (
    <div className="properties-form">
      <label>
        Log File Location
        <input
          value={configuration.logging.logFileLocation}
          onChange={(event) =>
            onChange({
              ...configuration,
              logging: { ...configuration.logging, logFileLocation: event.target.value }
            })
          }
        />
      </label>
      <label>
        Log Level
        <select
          value={configuration.logging.logLevel}
          onChange={(event) =>
            onChange({
              ...configuration,
              logging: { ...configuration.logging, logLevel: event.target.value }
            })
          }
        >
          <option>DEBUG</option>
          <option>INFO</option>
          <option>WARN</option>
          <option>ERROR</option>
        </select>
      </label>
      <label>
        Retention Policy
        <input
          value={configuration.logging.retentionPolicy}
          onChange={(event) =>
            onChange({
              ...configuration,
              logging: { ...configuration.logging, retentionPolicy: event.target.value }
            })
          }
        />
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={configuration.logging.consoleCapture}
          onChange={(event) =>
            onChange({
              ...configuration,
              logging: { ...configuration.logging, consoleCapture: event.target.checked }
            })
          }
        />
        Console Capture (stdout / stderr)
      </label>
    </div>
  );
}

function renderSection(props: SectionProps, section: PropertiesSection): ReactElement {
  switch (section) {
    case "agent":
      return <AgentSection {...props} />;
    case "connections":
      return <ConnectionsSection {...props} />;
    case "cli":
      return <CliSection {...props} />;
    case "pipelines":
      return <PipelinesSection {...props} />;
    case "metadata":
      return <MetadataSection {...props} />;
    case "capabilities":
      return <CapabilitiesSection {...props} />;
    case "deployment":
      return <DeploymentSection {...props} />;
    case "logging":
      return <LoggingSection {...props} />;
    default:
      return <AgentSection {...props} />;
  }
}

export function AgentPropertiesDialog() {
  const isOpen = useWorkspaceStore((state) => state.isPropertiesDialogOpen);
  const closeAgentProperties = useWorkspaceStore((state) => state.closeAgentProperties);
  const propertiesSection = useWorkspaceStore((state) => state.propertiesSection);
  const setPropertiesSection = useWorkspaceStore((state) => state.setPropertiesSection);
  const agentConfiguration = useWorkspaceStore((state) => state.agentConfiguration);
  const updateAgentConfiguration = useWorkspaceStore((state) => state.updateAgentConfiguration);
  const metadata = useWorkspaceStore((state) => state.metadata);
  const pipelineResults = useWorkspaceStore((state) => state.pipelineResults);
  const dialogRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState(loadDialogSize);
  const [pipelines, setPipelines] = useState<PipelineDefinition[]>([]);
  const [draft, setDraft] = useState<AgentConfiguration | null>(agentConfiguration);
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");

  function persistConfiguration(next: AgentConfiguration): void {
    setDraft(next);
    updateAgentConfiguration(next);
    setSaveState("saved");
    window.setTimeout(() => setSaveState("idle"), 1800);
  }

  useEffect(() => {
    if (isOpen) {
      setDraft(agentConfiguration);
      setSaveState("idle");
      void (async () => {
        const api = getMeridianApi();
        setPipelines(await api.pipelines.list());
      })();
    }
  }, [isOpen, agentConfiguration]);

  useEffect(() => {
    if (isOpen && agentConfiguration) {
      setDraft(agentConfiguration);
    }
  }, [agentConfiguration, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      saveDialogSize(size);
    }
  }, [isOpen, size]);

  if (!isOpen || !draft) {
    return null;
  }

  function startResize(origin: ReactMouseEvent): void {
    origin.preventDefault();
    origin.stopPropagation();
    const startX = origin.clientX;
    const startY = origin.clientY;
    const startWidth = size.width;
    const startHeight = size.height;

    function onMove(event: MouseEvent): void {
      setSize({
        width: Math.max(MIN_DIALOG_SIZE.width, startWidth + event.clientX - startX),
        height: Math.max(MIN_DIALOG_SIZE.height, startHeight + event.clientY - startY)
      });
    }

    function onUp(): void {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function applyChanges(): void {
    closeAgentProperties();
  }

  const sectionProps: SectionProps = {
    configuration: draft,
    onChange: persistConfiguration,
    pipelines,
    pipelineResults
  };

  return (
    <div className="modal-backdrop properties-backdrop" role="presentation" onClick={closeAgentProperties}>
      <section
        ref={dialogRef}
        className="properties-dialog"
        style={{ width: size.width, height: size.height }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-properties-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="properties-header">
          <div>
            <h2 id="agent-properties-title">{metadata?.name ?? draft.general.name} — Properties</h2>
            <p>Project configuration for this agent. Changes sync to agent.yml and deployment.yml.</p>
          </div>
          <button onClick={closeAgentProperties} aria-label="Close properties">
            <X size={18} />
          </button>
        </div>
        <div className="properties-body">
          <nav className="properties-nav" aria-label="Property sections">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                className={propertiesSection === section.id ? "active" : ""}
                onClick={() => setPropertiesSection(section.id)}
              >
                {section.label}
              </button>
            ))}
          </nav>
          <div className="properties-panel">{renderSection(sectionProps, propertiesSection)}</div>
        </div>
        <div className="properties-footer">
          <span className="properties-save-state">
            {saveState === "saved" ? "Saved to agent.yml and deployment.yml" : "Changes save automatically"}
          </span>
          <button className="primary" onClick={applyChanges}>
            Close
          </button>
        </div>
        <div className="properties-resize-handle" onMouseDown={startResize} aria-hidden="true" />
      </section>
    </div>
  );
}
