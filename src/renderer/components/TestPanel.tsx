import { useState } from "react";
import type { EnvironmentName } from "../../shared/types";
import { getMeridianApi, useWorkspaceStore } from "../store/workspaceStore";

const defaultInput = `{
  "summary": "Unable to access enterprise VPN",
  "description": "User cannot connect after MFA enrollment.",
  "priority": "High"
}`;

export function TestPanel() {
  const [environment, setEnvironment] = useState<EnvironmentName>("DEV");
  const [input, setInput] = useState(defaultInput);
  const [running, setRunning] = useState(false);
  const testResult = useWorkspaceStore((state) => state.testResult);
  const setTestResult = useWorkspaceStore((state) => state.setTestResult);
  const projectPaths = useWorkspaceStore((state) => state.projectPaths);
  const agentModel = useWorkspaceStore((state) => state.agentModel);

  async function captureTestLogs(result: { logs: string[]; trace: string[] }): Promise<void> {
    const logPath = projectPaths?.agentLog;
    if (!logPath) {
      return;
    }

    const api = getMeridianApi();
    await api.logging.append(logPath, "INFO", "Agent Started");
    for (const step of result.trace) {
      await api.logging.append(logPath, "INFO", step);
    }
    const output = [...result.logs, result.trace.join("\n")].filter(Boolean).join("\n");
    if (output) {
      await api.logging.captureRuntimeOutput(logPath, output, "stdout");
    }
    await api.logging.append(logPath, "INFO", "Agent Completed");
  }

  async function runTest(): Promise<void> {
    if (!agentModel) {
      setTestResult({
        status: "Failed",
        durationMs: 0,
        trace: [],
        output: {},
        errors: ["No agent project loaded. Create an agent to run tests."],
        warnings: [],
        logs: []
      });
      return;
    }

    setRunning(true);
    try {
      const flowId = agentModel.mainFlowPath.split("/").pop() ?? "main.flow";
      const result = await getMeridianApi().test.run(flowId, environment, input);
      setTestResult(result);
      await captureTestLogs(result);
      const user = await getMeridianApi().auth.getCurrentUser();
      const currentConfig = useWorkspaceStore.getState().agentConfiguration;
      if (user && currentConfig) {
        useWorkspaceStore.setState({
          agentConfiguration: { ...currentConfig, testedBy: user.displayName }
        });
      }
    } catch (error) {
      setTestResult({
        status: "Failed",
        durationMs: 0,
        trace: [],
        output: {},
        errors: [error instanceof Error ? error.message : "Invalid test input"],
        warnings: [],
        logs: ["Test execution failed before flow start"]
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="test-panel">
      <div className="panel-titlebar">
        <span>Test</span>
        <button onClick={() => void runTest()} disabled={running}>
          {running ? "Running..." : "Run Test"}
        </button>
      </div>
      <label className="compact-field">
        Environment
        <select value={environment} onChange={(event) => setEnvironment(event.target.value as EnvironmentName)}>
          <option>DEV</option>
          <option>QA</option>
          <option>UAT</option>
          <option>PROD</option>
        </select>
      </label>
      <label className="compact-field">
        Test Input
        <textarea className="json-input" value={input} onChange={(event) => setInput(event.target.value)} />
      </label>
      <div className="test-results">
        <div className="result-header">
          <span>Status: {testResult?.status ?? "Not Run"}</span>
          <span>{testResult ? `${testResult.durationMs} ms` : ""}</span>
        </div>
        <pre>{testResult ? JSON.stringify(testResult, null, 2) : "Execution trace, output, errors, warnings, and logs appear here."}</pre>
      </div>
    </section>
  );
}
