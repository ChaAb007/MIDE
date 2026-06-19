import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type {
  ConnectionAuthType,
  ProjectConnectionFile,
  ProjectConnectionType
} from "../../../shared/connectionTypes";
import { CONNECTION_STATUS_ICON, PROJECT_CONNECTION_TYPE_LABELS } from "../../../shared/connectionTypes";
import { useWorkspaceStore } from "../../store/workspaceStore";

const connectionTypes = Object.keys(PROJECT_CONNECTION_TYPE_LABELS) as ProjectConnectionType[];
const authTypes: ConnectionAuthType[] = ["oauth", "oauth2", "api-key", "basic", "bearer", "none", "custom"];

function ConnectionForm({
  draft,
  onChange
}: {
  draft: ProjectConnectionFile;
  onChange: (next: ProjectConnectionFile) => void;
}) {
  return (
    <div className="modal-body">
      <label>
        Connection Name
        <input value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
      </label>
      <label>
        Connection Type
        <select
          value={draft.type}
          onChange={(event) => onChange({ ...draft, type: event.target.value as ProjectConnectionType })}
        >
          {connectionTypes.map((type) => (
            <option key={type} value={type}>
              {PROJECT_CONNECTION_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Authentication Type
        <select
          value={draft.authentication.type}
          onChange={(event) =>
            onChange({ ...draft, authentication: { type: event.target.value as ConnectionAuthType } })
          }
        >
          {authTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label>
        URL / Endpoint
        <input value={draft.url} onChange={(event) => onChange({ ...draft, url: event.target.value })} />
      </label>
      <label>
        Description
        <textarea
          value={draft.description ?? ""}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </label>
    </div>
  );
}

export function ConnectionDialogs() {
  const dialog = useWorkspaceStore((state) => state.connectionDialog);
  const closeConnectionDialog = useWorkspaceStore((state) => state.closeConnectionDialog);
  const saveProjectConnection = useWorkspaceStore((state) => state.saveProjectConnection);
  const addProjectConnection = useWorkspaceStore((state) => state.addProjectConnection);
  const connectionTestResult = useWorkspaceStore((state) => state.connectionTestResult);
  const connectionRuntimeState = useWorkspaceStore((state) => state.connectionRuntimeState);
  const [draft, setDraft] = useState<ProjectConnectionFile | null>(null);

  useEffect(() => {
    setDraft(dialog?.draft ?? null);
  }, [dialog]);

  if (!dialog || !draft) {
    return null;
  }

  const title =
    dialog.mode === "add"
      ? "Add Connection"
      : dialog.mode === "edit"
        ? `Edit ${draft.name}`
        : dialog.mode === "test"
          ? `Test ${draft.name}`
          : `Logs — ${draft.name}`;

  function submit(): void {
    if (!dialog || !draft) {
      return;
    }

    if (dialog.mode === "add") {
      addProjectConnection(draft);
    } else if (dialog.mode === "edit") {
      saveProjectConnection(dialog.connectionPath ?? "", draft);
    }
    closeConnectionDialog();
  }

  const runtime = connectionRuntimeState[draft.name];
  const logs = runtime?.logs ?? [];

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-card" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
            <p>Project connection assets are stored in connections/*.conn</p>
          </div>
          <button onClick={closeConnectionDialog} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        {(dialog.mode === "add" || dialog.mode === "edit") && (
          <ConnectionForm draft={draft} onChange={setDraft} />
        )}

        {dialog.mode === "test" && connectionTestResult && (
          <div className="modal-body connection-test-result">
            <p>
              {CONNECTION_STATUS_ICON[connectionTestResult.status]} {connectionTestResult.status}
            </p>
            <p>Latency: {connectionTestResult.latencyMs} ms</p>
            <p>{connectionTestResult.response}</p>
            <p>Last Tested: {new Date(connectionTestResult.timestamp).toLocaleString()}</p>
            <ul>
              {connectionTestResult.steps.map((step) => (
                <li key={step.name}>
                  {step.status === "passed" ? "✓" : step.status === "failed" ? "✗" : "○"} {step.name} — {step.detail}
                </li>
              ))}
            </ul>
          </div>
        )}

        {dialog.mode === "logs" && (
          <div className="modal-body connection-log-view">
            {logs.length === 0 ? (
              <p>No connection activity recorded yet.</p>
            ) : (
              <pre>
                {logs
                  .map((entry) => {
                    const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                    return `${time} ${entry.message}${entry.operation ? ` (${entry.operation})` : ""}`;
                  })
                  .join("\n")}
              </pre>
            )}
          </div>
        )}

        <div className="modal-footer">
          <button onClick={closeConnectionDialog}>
            {dialog.mode === "test" || dialog.mode === "logs" ? "Close" : "Cancel"}
          </button>
          {(dialog.mode === "add" || dialog.mode === "edit") && (
            <button className="primary" onClick={submit}>
              Save
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
