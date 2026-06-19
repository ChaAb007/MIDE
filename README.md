# Meridian Studio

Meridian Studio is the enterprise desktop IDE for building, testing, packaging, validating, registering, deploying, and managing AI agents in the Meridian ecosystem.

## Stack Selection

Meridian Studio uses Electron, React, TypeScript, Monaco Editor, React Flow, and SQLite.

Electron was selected over Tauri for the initial enterprise foundation because Windows EXE packaging, native desktop APIs, Monaco compatibility, extension host patterns, offline filesystem access, and enterprise deployment tooling are more mature and predictable. The architecture keeps local services behind IPC boundaries so future migration of selected services to Rust, sidecars, or cloud sync does not require rewriting the renderer.

## Capabilities Scaffolded

- Enterprise dark IDE shell with top header, breadcrumb navigation, activity rail, explorer, tabbed workspace, inspector, test panel, and bottom console.
- React Flow foundation for large agent workflows with custom node types, conditional paths, minimap, grid, snap-to-grid, and connection handling.
- Monaco editor integration for Python, YAML, JSON, and Markdown files.
- SQLite-backed local-first settings storage for layouts, projects, and future plugin metadata.
- IPC service boundaries for project loading, layout persistence, local test execution, deployment pipeline execution, and plugin discovery.
- Windows EXE packaging through `electron-builder`.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run package
```

The Windows installer and executable artifacts are emitted to `release/`.

## Project Structure

```text
src/
  main/          Electron runtime, SQLite storage, IPC, local services
  renderer/      React IDE shell, panels, editors, flow designer
  shared/        Cross-process contracts and domain types
docs/
  architecture.md
  plugins.md
```

## Product Direction

This repository is intentionally structured as a long-term desktop product, not a throwaway prototype. The renderer owns UX composition, the main process owns local capabilities, and all cross-boundary behavior is expressed through typed contracts in `src/shared`.
