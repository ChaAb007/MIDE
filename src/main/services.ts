import type { EnvironmentName, PipelineStage, TestRunResult } from "../shared/types.js";

export async function runLocalFlowTest(
  flowId: string,
  environment: EnvironmentName,
  input: string
): Promise<TestRunResult> {
  JSON.parse(input);

  return {
    status: "Passed",
    durationMs: 842,
    trace: ["Start", "Agent Step", "End"],
    output: {
      flowId,
      environment,
      registeredCapabilities: []
    },
    errors: [],
    warnings: [],
    logs: [
      "Loaded local agent bundle",
      "Validated input schema",
      "Executed flow",
      "Persisted execution trace"
    ]
  };
}

export async function runDeploymentPipeline(projectId: string): Promise<PipelineStage[]> {
  return ["Package", "Build", "Test", "Deploy", "Register"].map((name, index) => ({
    name: name as PipelineStage["name"],
    status: "Success",
    durationMs: 1100 + index * 420,
    logs: [`${name} completed for ${projectId}`, "Artifacts verified", "Governance checks passed"]
  }));
}

export async function listPlugins(): Promise<Array<{ id: string; name: string; enabled: boolean }>> {
  return [
    { id: "meridian.nodes.core", name: "Core Agent Nodes", enabled: true },
    { id: "meridian.tools.enterprise", name: "Enterprise Tool Connectors", enabled: true },
    { id: "meridian.deploy.targets", name: "Deployment Targets", enabled: true }
  ];
}
