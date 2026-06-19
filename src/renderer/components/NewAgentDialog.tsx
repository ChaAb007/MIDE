import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { AgentType } from "../../shared/types";
import { useWorkspaceStore } from "../store/workspaceStore";

function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");
}

export function NewAgentDialog() {
  const isOpen = useWorkspaceStore((state) => state.isNewAgentDialogOpen);
  const close = useWorkspaceStore((state) => state.closeNewAgentDialog);
  const createAgent = useWorkspaceStore((state) => state.createAgent);
  const [name, setName] = useState("");
  const [agentType, setAgentType] = useState<AgentType>("workflow");
  const [description, setDescription] = useState("");
  const [capabilityInput, setCapabilityInput] = useState("");
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const normalizedName = useMemo(() => normalizeName(name), [name]);
  const isValid = normalizedName.length > 0 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedName);

  if (!isOpen) {
    return null;
  }

  function addCapability(): void {
    const value = capabilityInput.trim();
    if (value && !capabilities.includes(value)) {
      setCapabilities([...capabilities, value]);
    }
    setCapabilityInput("");
  }

  function submit(): void {
    if (!isValid) {
      return;
    }

    createAgent({
      name: normalizedName,
      agentType,
      description,
      capabilities
    });
    setName("");
    setAgentType("workflow");
    setDescription("");
    setCapabilities([]);
    setCapabilityInput("");
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="new-agent-title">
        <div className="modal-header">
          <div>
            <h2 id="new-agent-title">Create New Agent</h2>
            <p>Generate a Meridian agent workspace with starter metadata and source files.</p>
          </div>
          <button onClick={close} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <label>
            Agent Name
            <input
              autoFocus
              value={name}
              placeholder="my-enterprise-agent"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className={`validation-row ${isValid ? "valid" : ""}`}>
            {normalizedName ? `Will create: ${normalizedName}` : "Required. Use lowercase words; spaces become hyphens."}
          </div>
          <label>
            Agent Type
            <select value={agentType} onChange={(event) => setAgentType(event.target.value as AgentType)}>
              <option value="workflow">Workflow Agent</option>
              <option value="tool">Tool Agent</option>
              <option value="rag">RAG Agent</option>
              <option value="conversational">Conversational Agent</option>
              <option value="custom">Custom Agent</option>
            </select>
          </label>
          <label>
            Description
            <textarea
              value={description}
              placeholder="Handles Jira ticket creation and ticket updates."
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label>
            Capabilities
            <div className="tag-editor">
              <input
                value={capabilityInput}
                placeholder="Jira, Ticket Creation, Search"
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
            {capabilities.map((capability) => (
              <button
                key={capability}
                onClick={() => setCapabilities(capabilities.filter((item) => item !== capability))}
              >
                {capability}
              </button>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={!isValid} onClick={submit}>
            Create
          </button>
        </div>
      </section>
    </div>
  );
}
