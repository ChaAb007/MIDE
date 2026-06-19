import { app, BrowserWindow, shell } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installApplicationMenu, isExitInProgress, requestExit, shouldAllowWindowClose } from "./appMenu.js";
import { getDatabase } from "./database.js";
import { registerIpcHandlers } from "./ipc.js";
import { createDefaultShortcutRegistry } from "./shortcutRegistry.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
const shortcutRegistry = createDefaultShortcutRegistry();

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1680,
    height: 1040,
    minWidth: 1280,
    minHeight: 820,
    title: "Meridian Studio",
    backgroundColor: "#0B0F14",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  window.once("ready-to-show", () => window.show());
  window.on("close", (event) => {
    if (!shouldAllowWindowClose(window)) {
      event.preventDefault();
    }
  });

  window.webContents.on("before-input-event", (event, input) => {
    if (input.key === "Escape" && window.isFullScreen()) {
      event.preventDefault();
      window.setFullScreen(false);
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  if (isDev) {
    window.loadURL("http://localhost:5173");
    window.webContents.openDevTools({ mode: "detach" });
  } else {
    window.loadFile(path.join(__dirname, "../renderer/index.html"));
  }

  return window;
}

app.whenReady().then(() => {
  getDatabase();
  registerIpcHandlers();
  installApplicationMenu(shortcutRegistry, createMainWindow);
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", (event) => {
  if (!isExitInProgress() && BrowserWindow.getAllWindows().length > 0) {
    event.preventDefault();
    void requestExit();
  }
});
