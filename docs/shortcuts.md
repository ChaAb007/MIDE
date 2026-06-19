# Shortcut Architecture

Meridian Studio uses a centralized shortcut registry in the Electron main process.

## Current Model

- `ShortcutRegistry` owns command identifiers, labels, accelerators, and enabled state.
- Native menu items consume registered accelerators.
- Menu actions dispatch stable command IDs to the renderer through the preload bridge.
- The renderer handles commands through workspace-level actions, keeping UI behavior independent from native menu implementation.

## Command IDs

```text
file.new
file.open
file.save
file.saveAs
file.refresh
view.toggleFullScreen
file.closeStudio
file.closeWindow
app.exit
```

## Future Direction

The registry is intentionally command-based so the same actions can later be exposed through:

- Command Palette
- User-customizable shortcuts
- Shortcut profiles
- Windows, Linux, and macOS key maps
- Accessibility-aware remapping
- Extension-contributed commands
