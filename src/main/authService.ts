import type { AuthProvider, AuthUser } from "../shared/types.js";
import { readSetting, writeSetting } from "./database.js";

const AUTH_KEY = "auth";
const DEFAULT_USER: AuthUser = {
  id: "local-dev-user",
  displayName: "Meridian Developer",
  email: "developer@meridian.local",
  provider: "azure-ad",
  roles: ["agent.developer", "pipeline.dev.execute", "pipeline.qa.execute"]
};

export function getCurrentUser(): AuthUser {
  return readSetting<AuthUser>(AUTH_KEY) ?? DEFAULT_USER;
}

export function setAuthProvider(provider: AuthProvider): void {
  const user = getCurrentUser();
  writeSetting(AUTH_KEY, { ...user, provider });
}

export function userCanExecutePipeline(user: AuthUser, pipelineName: string): boolean {
  const permission = `pipeline.${pipelineName}.execute`;
  return user.roles.includes("pipeline.admin") || user.roles.includes(permission);
}

export function stampAudit<T extends Record<string, string | undefined>>(record: T, actor: string, field: keyof T): T {
  return { ...record, [field]: actor };
}
