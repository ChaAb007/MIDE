import type { PipelineDefinition, PipelineStage } from "../shared/types.js";
import { readSetting, writeSetting } from "./database.js";
import { getCurrentUser, userCanExecutePipeline } from "./authService.js";
import { appendProjectLog } from "./loggingService.js";

const PIPELINES_KEY = "pipelines";

const DEFAULT_PIPELINES: PipelineDefinition[] = [
  {
    id: "dev",
    name: "dev",
    deploymentTarget: "development",
    stages: ["Package", "Build", "Test", "Deploy", "Register"],
    permissions: ["pipeline.dev.execute"],
    createdBy: "Meridian Developer"
  },
  {
    id: "qa",
    name: "qa",
    deploymentTarget: "quality-assurance",
    stages: ["Package", "Build", "Test", "Deploy", "Register"],
    permissions: ["pipeline.qa.execute"],
    createdBy: "Meridian Developer"
  },
  {
    id: "prod",
    name: "prod",
    deploymentTarget: "production",
    stages: ["Package", "Build", "Test", "Deploy", "Register"],
    permissions: ["pipeline.prod.execute"],
    createdBy: "Meridian Developer"
  }
];

export function listPipelines(): PipelineDefinition[] {
  return readSetting<PipelineDefinition[]>(PIPELINES_KEY) ?? DEFAULT_PIPELINES;
}

export function savePipeline(pipeline: PipelineDefinition): void {
  const user = getCurrentUser();
  const pipelines = listPipelines();
  const existing = pipelines.find((item) => item.id === pipeline.id);
  const next = existing
    ? pipelines.map((item) =>
        item.id === pipeline.id
          ? { ...pipeline, modifiedBy: user.displayName, createdBy: item.createdBy ?? user.displayName }
          : item
      )
    : [...pipelines, { ...pipeline, createdBy: user.displayName, modifiedBy: user.displayName }];
  writeSetting(PIPELINES_KEY, next);
}

export async function executePipeline(
  projectId: string,
  pipelineName: string,
  projectLogPath?: string
): Promise<{ allowed: boolean; stages: PipelineStage[]; message?: string }> {
  const user = getCurrentUser();
  const pipeline = listPipelines().find((item) => item.name === pipelineName) ?? listPipelines()[0];

  if (!userCanExecutePipeline(user, pipeline.name)) {
    return {
      allowed: false,
      stages: [],
      message: "Access Denied\nUser does not have permission to execute this pipeline."
    };
  }

  const stages: PipelineStage[] = pipeline.stages.map((name, index) => {
    const logs = [`${name} completed for ${projectId}`, `Executed by ${user.displayName}`, "Governance checks passed"];
    if (projectLogPath) {
      appendProjectLog(projectLogPath, "INFO", `${name} completed for ${projectId}`);
    }
    return {
      name,
      status: "Success",
      durationMs: 900 + index * 350,
      logs
    };
  });

  return { allowed: true, stages };
}
