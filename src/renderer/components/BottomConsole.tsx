import { AlertTriangle, CheckCircle2, CircleDashed, PackageCheck, Play } from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";

export function BottomConsole() {
  const pipeline = useWorkspaceStore((state) => state.pipeline);
  const problems = useWorkspaceStore((state) => state.syncProblems);
  const runDeployment = useWorkspaceStore((state) => state.runDeployment);

  return (
    <section className="bottom-console">
      <div className="console-tabs">
        <button className="active">Deployment Pipeline</button>
        <button>Problems</button>
        <button>Logs</button>
        <button>Output</button>
      </div>
      <div className="console-content">
        <div className="pipeline">
          <div className="console-section-title">
            <span>Package → Build → Deploy → Register</span>
            <button onClick={() => void runDeployment()}>
              <Play size={13} />
              Run Pipeline
            </button>
          </div>
          <div className="pipeline-stages">
            {pipeline.map((stage) => (
              <div className="pipeline-stage" key={stage.name}>
                {stage.status === "Success" ? <CheckCircle2 size={18} /> : <CircleDashed size={18} />}
                <strong>{stage.name}</strong>
                <span>{stage.status}</span>
                <small>{stage.durationMs ? `${stage.durationMs} ms` : "Waiting"}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="problems-list">
          <div className="console-section-title">
            <span>Problems</span>
            <PackageCheck size={14} />
          </div>
          {problems.map((problem) => (
            <div className="problem-row" key={problem.id}>
              <AlertTriangle size={14} />
              <span>{problem.severity}</span>
              <p>{problem.message}</p>
            </div>
          ))}
          {problems.length === 0 && <div className="problem-row clean">No synchronization problems detected.</div>}
        </div>
      </div>
    </section>
  );
}
