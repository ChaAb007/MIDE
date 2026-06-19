# Extension Framework

Meridian Studio is structured for a plugin system that can grow into an enterprise marketplace while remaining safe for regulated environments.

## Plugin Contributions

Plugins can contribute:

- Custom flow nodes
- Custom model providers
- Custom tool adapters
- Custom validators
- Agent templates
- Deployment targets
- Commands and menus
- Schema definitions
- Governance checks

## Manifest Shape

```json
{
  "id": "com.example.jira-enterprise",
  "name": "Jira Enterprise Tools",
  "version": "1.0.0",
  "publisher": "Example Corp",
  "contributes": {
    "tools": ["jira.createIssue", "jira.addComment"],
    "nodes": ["jira.createTicket"],
    "validators": ["jira.requiredFields"],
    "templates": ["my-enterprise-agent"]
  },
  "activationEvents": ["onTool:jira.createIssue", "onFlowNode:jira.createTicket"]
}
```

## Runtime Model

The recommended production model is a sandboxed extension host process. The UI should never execute plugin code directly. Plugins register capabilities with the main process, and renderer components consume already-validated contributions through typed APIs.

## Security Controls

- Manifest allowlists for regulated tenants
- Offline plugin bundles
- Signature verification
- Capability-scoped permissions
- Audit logging for plugin activation
- Separate execution host for untrusted plugin code
- Policy hooks for governance approval
