import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

function formatTimestamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function resolveLogPath(projectLogPath: string): string {
  if (path.isAbsolute(projectLogPath)) {
    return projectLogPath;
  }

  return path.join(app.getPath("userData"), "projects", projectLogPath.replace(/^\/+/, "").replace(/\//g, path.sep));
}

export function appendProjectLog(projectLogPath: string, level: string, message: string): void {
  const target = resolveLogPath(projectLogPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.appendFileSync(target, `${formatTimestamp()} ${level} ${message}\n`, "utf8");
}

export function captureRuntimeOutput(projectLogPath: string, output: string, stream: "stdout" | "stderr"): void {
  const level = stream === "stderr" ? "ERROR" : "INFO";
  output
    .split(/\r?\n/)
    .filter(Boolean)
    .forEach((line) => appendProjectLog(projectLogPath, level, line));
}
