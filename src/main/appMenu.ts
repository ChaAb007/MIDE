import { app, BrowserWindow, dialog, Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { AutoSaveMode, DesktopMenuCommand } from "../shared/types.js";
import { readSetting, writeSetting } from "./database.js";
import { clearLifecycleState, confirmRiskyWindowAction } from "./lifecycle.js";
import type { ShortcutRegistry } from "./shortcutRegistry.js";

const AUTO_SAVE_KEY = "autoSaveMode";
let isExiting = false;
let createWindowCallback: (() => BrowserWindow) | undefined;
const confirmedCloseWindowIds = new Set<number>();

function focusedWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
}

function sendCommand(window: BrowserWindow | null, command: DesktopMenuCommand): void {
  window?.webContents.send("desktop:menu-command", command);
}

function shortcut(registry: ShortcutRegistry, command: DesktopMenuCommand): string | undefined {
  const definition = registry.get(command);
  return definition?.enabled ? definition.accelerator : undefined;
}

function getAutoSaveMode(): AutoSaveMode {
  return readSetting<AutoSaveMode>(AUTO_SAVE_KEY) ?? "afterDelay";
}

function setAutoSaveMode(mode: AutoSaveMode, registry: ShortcutRegistry): void {
  writeSetting(AUTO_SAVE_KEY, mode);
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("preferences:auto-save-changed", mode);
  }
  installApplicationMenu(registry, createWindowCallback);
}

async function runAfterPrompt(window: BrowserWindow | null, command: DesktopMenuCommand): Promise<void> {
  if (!window) {
    return;
  }

  const decision = await confirmRiskyWindowAction(window);
  if (decision === "cancel") {
    return;
  }

  if (decision === "save") {
    sendCommand(window, "file.save");
  }

  sendCommand(window, command);
}

async function openProject(window: BrowserWindow | null): Promise<void> {
  if (!window) {
    return;
  }

  const decision = await confirmRiskyWindowAction(window);
  if (decision === "cancel") {
    return;
  }

  if (decision === "save") {
    sendCommand(window, "file.save");
  }

  const result = await dialog.showOpenDialog(window, {
    title: "Open Meridian Project",
    properties: ["openFile", "openDirectory"],
    filters: [
      { name: "Meridian Projects", extensions: ["meridian", "mstudio", "agent", "zip"] },
      { name: "All Files", extensions: ["*"] }
    ]
  });

  if (!result.canceled) {
    sendCommand(window, "file.open");
  }
}

async function saveAs(window: BrowserWindow | null): Promise<void> {
  if (!window) {
    return;
  }

  const result = await dialog.showSaveDialog(window, {
    title: "Save As",
    defaultPath: "agent.yaml",
    filters: [
      { name: "Meridian Agent Files", extensions: ["yaml", "flow", "json", "py", "md"] },
      { name: "All Files", extensions: ["*"] }
    ]
  });

  if (!result.canceled) {
    sendCommand(window, "file.saveAs");
  }
}

export async function requestCloseWindow(window: BrowserWindow): Promise<void> {
  if (confirmedCloseWindowIds.has(window.id)) {
    return;
  }

  const decision = await confirmRiskyWindowAction(window);
  if (decision === "cancel") {
    return;
  }

  if (decision === "save") {
    sendCommand(window, "file.save");
  }

  confirmedCloseWindowIds.add(window.id);
  window.close();
}

export async function requestExit(): Promise<void> {
  const windows = BrowserWindow.getAllWindows();

  for (const window of windows) {
    const decision = await confirmRiskyWindowAction(window);
    if (decision === "cancel") {
      return;
    }

    if (decision === "save") {
      sendCommand(window, "file.save");
    }
  }

  isExiting = true;
  app.quit();
}

export function isExitInProgress(): boolean {
  return isExiting;
}

export function shouldAllowWindowClose(window: BrowserWindow): boolean {
  if (isExiting || confirmedCloseWindowIds.has(window.id)) {
    clearLifecycleState(window.id);
    return true;
  }

  void requestCloseWindow(window);
  return false;
}

export function installApplicationMenu(registry: ShortcutRegistry, createWindow?: () => BrowserWindow): void {
  createWindowCallback = createWindow ?? createWindowCallback;
  const autoSaveMode = getAutoSaveMode();
  const template: MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        {
          label: "New Agent",
          accelerator: shortcut(registry, "file.newAgent"),
          click: () => void runAfterPrompt(focusedWindow(), "file.newAgent")
        },
        {
          label: "Open",
          accelerator: shortcut(registry, "file.open"),
          click: () => void openProject(focusedWindow())
        },
        {
          label: "Save",
          accelerator: shortcut(registry, "file.save"),
          click: () => sendCommand(focusedWindow(), "file.save")
        },
        {
          label: "Save As",
          accelerator: shortcut(registry, "file.saveAs"),
          click: () => void saveAs(focusedWindow())
        },
        {
          label: "Refresh",
          accelerator: shortcut(registry, "file.refresh"),
          click: () => sendCommand(focusedWindow(), "file.refresh")
        },
        {
          label: "Full Screen",
          accelerator: shortcut(registry, "view.toggleFullScreen"),
          click: () => {
            const window = focusedWindow();
            window?.setFullScreen(!window.isFullScreen());
          }
        },
        {
          label: "Auto Save",
          submenu: [
            {
              label: "Enabled",
              type: "checkbox",
              accelerator: "CommandOrControl+Alt+S",
              checked: autoSaveMode !== "off",
              click: () => setAutoSaveMode(autoSaveMode === "off" ? "afterDelay" : "off", registry)
            },
            { type: "separator" },
            {
              label: "Off",
              type: "radio",
              checked: autoSaveMode === "off",
              click: () => setAutoSaveMode("off", registry)
            },
            {
              label: "After Delay (5 seconds)",
              type: "radio",
              checked: autoSaveMode === "afterDelay",
              click: () => setAutoSaveMode("afterDelay", registry)
            },
            {
              label: "On Focus Change",
              type: "radio",
              checked: autoSaveMode === "onFocusChange",
              click: () => setAutoSaveMode("onFocusChange", registry)
            }
          ]
        },
        { type: "separator" },
        {
          label: "Close Studio",
          accelerator: shortcut(registry, "file.closeStudio"),
          click: () => void runAfterPrompt(focusedWindow(), "file.closeStudio")
        },
        {
          label: "Close Window",
          accelerator: shortcut(registry, "file.closeWindow"),
          click: () => {
            const window = focusedWindow();
            if (window) {
              void requestCloseWindow(window);
            }
          }
        },
        {
          label: "Exit",
          accelerator: shortcut(registry, "app.exit"),
          click: () => void requestExit()
        }
      ]
    },
    {
      label: "Edit",
      submenu: [
        { label: "Undo", role: "undo", accelerator: "CommandOrControl+Z" },
        { label: "Redo", role: "redo", accelerator: "CommandOrControl+Y" },
        { type: "separator" },
        { label: "Cut", role: "cut", accelerator: "CommandOrControl+X" },
        { label: "Copy", role: "copy", accelerator: "CommandOrControl+C" },
        { label: "Paste", role: "paste", accelerator: "CommandOrControl+V" },
        { label: "Delete", role: "delete", accelerator: "Delete" },
        { type: "separator" },
        { label: "Select All", role: "selectAll", accelerator: "CommandOrControl+A" },
        { label: "Find", accelerator: "CommandOrControl+F", click: () => sendCommand(focusedWindow(), "view.activity.search") },
        { label: "Replace", accelerator: "CommandOrControl+H", click: () => sendCommand(focusedWindow(), "view.activity.search") }
      ]
    },
    {
      label: "View",
      submenu: [
        {
          label: "Explorer",
          accelerator: shortcut(registry, "view.activity.explorer"),
          click: () => sendCommand(focusedWindow(), "view.activity.explorer")
        },
        {
          label: "Search",
          accelerator: shortcut(registry, "view.activity.search"),
          click: () => sendCommand(focusedWindow(), "view.activity.search")
        },
        {
          label: "Extensions",
          accelerator: shortcut(registry, "view.activity.extensions"),
          click: () => sendCommand(focusedWindow(), "view.activity.extensions")
        },
        { type: "separator" },
        { label: "Zoom In", role: "zoomIn", accelerator: "CommandOrControl+=" },
        { label: "Zoom Out", role: "zoomOut", accelerator: "CommandOrControl+-" },
        { label: "Reset Zoom", role: "resetZoom", accelerator: "CommandOrControl+0" },
        { type: "separator" },
        {
          label: "Toggle Sidebar",
          accelerator: shortcut(registry, "view.toggleSidebar"),
          click: () => sendCommand(focusedWindow(), "view.toggleSidebar")
        },
        {
          label: "Toggle Bottom Panel",
          click: () => sendCommand(focusedWindow(), "view.toggleBottomPanel")
        },
        {
          label: "Toggle Right Panel",
          click: () => sendCommand(focusedWindow(), "view.toggleRightPanel")
        }
      ]
    },
    {
      label: "Window",
      submenu: [
        {
          label: "New Window",
          accelerator: "CommandOrControl+Shift+N",
          click: () => {
            createWindow?.();
          }
        },
        {
          label: "Switch Workspace",
          click: () => sendCommand(focusedWindow(), "window.switchWorkspace")
        },
        { type: "separator" },
        { label: "Minimize", role: "minimize" },
        {
          label: "Maximize",
          click: () => focusedWindow()?.maximize()
        },
        {
          label: "Restore",
          click: () => focusedWindow()?.unmaximize()
        },
        { type: "separator" },
        {
          label: "Close Window",
          accelerator: shortcut(registry, "file.closeWindow"),
          click: () => {
            const window = focusedWindow();
            if (window) {
              void requestCloseWindow(window);
            }
          }
        }
      ]
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Documentation",
          click: () => void shell.openExternal("https://docs.meridian.local/studio")
        },
        {
          label: "Keyboard Shortcuts",
          accelerator: shortcut(registry, "help.keyboardShortcuts"),
          click: () => sendCommand(focusedWindow(), "help.keyboardShortcuts")
        },
        {
          label: "Release Notes",
          click: () => sendCommand(focusedWindow(), "help.releaseNotes")
        },
        {
          label: "Check for Updates",
          click: () => sendCommand(focusedWindow(), "help.checkForUpdates")
        },
        { type: "separator" },
        {
          label: "About Meridian Studio",
          click: () => sendCommand(focusedWindow(), "help.about")
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
