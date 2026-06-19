# Meridian Studio Architecture

## Product Shape

Meridian Studio is a local-first enterprise desktop IDE. It is designed to remain fully usable offline while preparing clean integration points for Meridian Platform registration, governance, marketplace, cloud synchronization, and collaboration.

## Runtime Architecture

- **Desktop Shell:** Electron provides the Windows desktop runtime, installer support, native menus, secure preload bridge, filesystem access, and enterprise packaging compatibility.
- **Renderer:** React and TypeScript power the IDE shell. The renderer is treated as a pure application UI and communicates with local services only through the typed `window.meridian` API.
- **Editor Layer:** Monaco Editor is used for Python, YAML, JSON, and Markdown editing. Language services can be expanded with Meridian-specific schemas, completions, validators, and go-to-definition providers.
- **Flow Designer:** React Flow provides the workflow canvas, custom node rendering, connection handling, minimap, snap-to-grid, and future auto-layout integration.
- **Local Services:** Electron main-process services handle project metadata, layout persistence, package/build/deploy/register orchestration, plugin discovery, and local test execution.
- **Local Storage:** SQLite stores project indexes, recent files, layout preferences, environment configs, templates, plugin manifests, validation results, and execution history.

## Process Boundaries

```text
Renderer UI
  -> Preload bridge
    -> Typed IPC handlers
      -> Local services
        -> SQLite, filesystem, agent runtime, package builders, deployment adapters
```

The renderer does not use Node integration. Main-process APIs are intentionally coarse-grained and versionable so future collaboration or cloud sync can be added without changing every UI component.

## Domain Modules

- **Project System:** Tracks projects, files, tabs, recent workspaces, workspace settings, and templates.
- **Agent Configuration:** Owns metadata, ownership, departments, business domain, versions, tags, environments, capabilities, schemas, and dependencies.
- **Flow Engine:** Owns node definitions, edge validation, branching, cycle detection, schema contracts, execution traces, and replay data.
- **Tool Registry:** Manages enterprise tools such as Jira, ServiceNow, SAP, Salesforce, Azure, AWS, Slack, Teams, and custom APIs.
- **Model Registry:** Manages GPT, Claude, Gemini, Llama, Qwen, Mistral, enterprise models, runtime parameters, context windows, fallbacks, and governance policies.
- **Test Runner:** Executes selected flows locally against environment profiles and records duration, traces, outputs, warnings, errors, and logs.
- **Deployment Pipeline:** Packages, builds, deploys, and registers agents with stage status, duration, logs, and artifacts.
- **Problems Service:** Aggregates lint issues, schema violations, missing configuration, broken flow connections, and governance suggestions.
- **Extension Host:** Loads plugin manifests and contributes custom nodes, models, tools, validators, templates, deployment targets, and commands.

## Packaging Strategy

The initial target is a signed Windows NSIS installer and desktop EXE via `electron-builder`.

Release pipeline:

1. Typecheck and build renderer/main bundles.
2. Run validation, linting, and integration tests.
3. Package Electron application.
4. Sign Windows artifacts with enterprise code-signing certificate.
5. Produce offline installer and update metadata.
6. Publish to enterprise software distribution channels.

## Scaling Strategy

- Large flows should be virtualized at the canvas level, indexed in SQLite, and validated incrementally.
- Node definitions should be schema-driven to support hundreds of node variants without hardcoding forms.
- Test and deployment execution should move into isolated worker processes or sidecars for long-running jobs.
- Project indexes should be updated by filesystem watchers with debounce and persisted snapshots.
- Future collaboration should layer on top of project event logs rather than replacing local storage.
