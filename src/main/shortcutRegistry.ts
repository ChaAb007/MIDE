import type { DesktopMenuCommand } from "../shared/types.js";

export interface ShortcutDefinition {
  command: DesktopMenuCommand;
  label: string;
  accelerator: string;
  enabled: boolean;
}

export class ShortcutRegistry {
  private readonly shortcuts = new Map<DesktopMenuCommand, ShortcutDefinition>();

  registerShortcut(definition: Omit<ShortcutDefinition, "enabled"> & { enabled?: boolean }): void {
    this.shortcuts.set(definition.command, {
      ...definition,
      enabled: definition.enabled ?? true
    });
  }

  unregisterShortcut(command: DesktopMenuCommand): void {
    this.shortcuts.delete(command);
  }

  enableShortcut(command: DesktopMenuCommand): void {
    this.setEnabled(command, true);
  }

  disableShortcut(command: DesktopMenuCommand): void {
    this.setEnabled(command, false);
  }

  get(command: DesktopMenuCommand): ShortcutDefinition | undefined {
    return this.shortcuts.get(command);
  }

  private setEnabled(command: DesktopMenuCommand, enabled: boolean): void {
    const shortcut = this.shortcuts.get(command);
    if (shortcut) {
      this.shortcuts.set(command, { ...shortcut, enabled });
    }
  }
}

export function createDefaultShortcutRegistry(): ShortcutRegistry {
  const registry = new ShortcutRegistry();

  registry.registerShortcut({ command: "file.newAgent", label: "New Agent", accelerator: "CommandOrControl+N" });
  registry.registerShortcut({ command: "file.open", label: "Open", accelerator: "CommandOrControl+O" });
  registry.registerShortcut({ command: "file.save", label: "Save", accelerator: "CommandOrControl+S" });
  registry.registerShortcut({
    command: "file.saveAs",
    label: "Save As",
    accelerator: "CommandOrControl+Shift+S"
  });
  registry.registerShortcut({ command: "file.refresh", label: "Refresh", accelerator: "F5" });
  registry.registerShortcut({ command: "view.toggleFullScreen", label: "Full Screen", accelerator: "F11" });
  registry.registerShortcut({
    command: "view.activity.explorer",
    label: "Explorer",
    accelerator: "CommandOrControl+Shift+E"
  });
  registry.registerShortcut({
    command: "view.activity.search",
    label: "Search",
    accelerator: "CommandOrControl+Shift+F"
  });
  registry.registerShortcut({
    command: "view.activity.extensions",
    label: "Extensions",
    accelerator: "CommandOrControl+Shift+X"
  });
  registry.registerShortcut({
    command: "view.toggleSidebar",
    label: "Toggle Sidebar",
    accelerator: "CommandOrControl+B"
  });
  registry.registerShortcut({
    command: "file.closeStudio",
    label: "Close Studio",
    accelerator: "CommandOrControl+Shift+W"
  });
  registry.registerShortcut({
    command: "file.closeWindow",
    label: "Close Window",
    accelerator: "CommandOrControl+W"
  });
  registry.registerShortcut({
    command: "help.keyboardShortcuts",
    label: "Keyboard Shortcuts",
    accelerator: "CommandOrControl+K"
  });
  registry.registerShortcut({ command: "app.exit", label: "Exit", accelerator: "Alt+F4" });

  return registry;
}
