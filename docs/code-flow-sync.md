# Code to Flow Synchronization

Meridian Studio synchronizes code and the visual designer through an internal Agent Model.

```text
Code Definition
  -> Agent Model
    -> Flow Definition
    -> UI Representation
```

Python source is not the source of truth, and the Flow Designer is not the source of truth. Both update or read the Agent Model.

## Current Behavior

- Python methods decorated with `@agent_step` are discovered from `main.py`.
- Existing flow nodes are marked `implemented` or `missing` based on discovered methods.
- New decorated methods become `availableSteps` and are shown as "Add To Flow" suggestions.
- Adding or reordering steps updates the Agent Model and regenerates `flows/main.flow`.
- Flow edits do not rewrite Python source. Developers keep control of implementation code.
- Selecting a flow node can open its source method.
- Monaco exposes a context menu action to highlight the corresponding flow node from code.
- Problems panel reports missing implementations, broken connections, duplicate node IDs, disconnected nodes, and available steps.

## Future Extension Points

The same model can support:

- Generate Flow From Code
- Generate Code From Flow
- Flow optimization suggestions
- Complexity analysis
- Dependency visualization
- Execution replay
- Agent simulation
- Flow recommendations
