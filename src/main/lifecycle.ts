import { BrowserWindow, dialog } from "electron";
import type { LifecycleState } from "../shared/types.js";

const defaultLifecycleState: LifecycleState = {
  hasUnsavedChanges: false,
  hasRunningTests: false,
  hasActiveDeployments: false
};

const lifecycleByWindow = new Map<number, LifecycleState>();

export function updateLifecycleState(windowId: number, state: LifecycleState): void {
  lifecycleByWindow.set(windowId, state);
}

export function getLifecycleState(window: BrowserWindow): LifecycleState {
  return lifecycleByWindow.get(window.id) ?? defaultLifecycleState;
}

export async function confirmRiskyWindowAction(window: BrowserWindow): Promise<"proceed" | "save" | "cancel"> {
  const state = getLifecycleState(window);
  const messages: string[] = [];

  if (state.hasUnsavedChanges) {
    messages.push("You have unsaved changes.");
  }

  if (state.hasRunningTests) {
    messages.push("Tests are currently running.");
  }

  if (state.hasActiveDeployments) {
    messages.push("Deployments are currently active.");
  }

  if (messages.length === 0) {
    return "proceed";
  }

  const result = await dialog.showMessageBox(window, {
    type: "warning",
    title: "Meridian Studio",
    message: messages.join("\n"),
    detail: "Choose how Meridian Studio should continue.",
    buttons: ["Save", "Don't Save", "Cancel"],
    defaultId: 0,
    cancelId: 2,
    noLink: true
  });

  if (result.response === 0) {
    return "save";
  }

  return result.response === 1 ? "proceed" : "cancel";
}

export function clearLifecycleState(windowId: number): void {
  lifecycleByWindow.delete(windowId);
}
