import { useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection
} from "@xyflow/react";
import { GitBranch, Grid3X3, Maximize, Route, ScanSearch, ZoomIn, ZoomOut } from "lucide-react";
import { emptyFlowEdges, emptyFlowNodes } from "../../data/flow";
import { createFlowReactEdges, createFlowReactNodes } from "../../sync/agentModelSync";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { AgentNode } from "./AgentNode";

export function FlowDesigner() {
  const agentModel = useWorkspaceStore((state) => state.agentModel);
  const syncProblems = useWorkspaceStore((state) => state.syncProblems);
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const setSelectedNode = useWorkspaceStore((state) => state.setSelectedNode);
  const openSourceForNode = useWorkspaceStore((state) => state.openSourceForNode);
  const reorderFlowStep = useWorkspaceStore((state) => state.reorderFlowStep);
  const addStepToFlow = useWorkspaceStore((state) => state.addStepToFlow);
  const nodeTypes = useMemo(() => ({ agentNode: AgentNode }), []);
  const nodes = useMemo(() => {
    const source = agentModel ? createFlowReactNodes(agentModel) : emptyFlowNodes;
    return source.map((node) => ({ ...node, selected: node.id === selectedNodeId }));
  }, [agentModel, selectedNodeId]);
  const edges = useMemo(() => (agentModel ? createFlowReactEdges(agentModel) : emptyFlowEdges), [agentModel]);

  const onConnect = (connection: Connection) => {
    console.info("Connection requested through Agent Model", connection);
  };

  return (
    <div className="flow-shell">
      <div className="designer-toolbar">
        <button>
          <Route size={14} />
          Auto Layout
        </button>
        <button>
          <ZoomIn size={14} />
          Zoom In
        </button>
        <button>
          <ZoomOut size={14} />
          Zoom Out
        </button>
        <button>
          <Maximize size={14} />
          Fit Screen
        </button>
        <button>
          <ScanSearch size={14} />
          Mini Map
        </button>
        <button>
          <Grid3X3 size={14} />
          Grid
        </button>
        <button>
          <GitBranch size={14} />
          Validate ({syncProblems.length})
        </button>
        {selectedNodeId && (
          <>
            <button onClick={() => openSourceForNode(selectedNodeId)}>Open Source</button>
            <button onClick={() => openSourceForNode(selectedNodeId)}>Go To Method</button>
            <button onClick={() => reorderFlowStep(selectedNodeId, "up")}>Move Up</button>
            <button onClick={() => reorderFlowStep(selectedNodeId, "down")}>Move Down</button>
          </>
        )}
      </div>
      {agentModel?.availableSteps.length ? (
        <div className="available-steps">
          <span>New Flow Node Available</span>
          {agentModel.availableSteps.map((step) => (
            <button key={step.id} onClick={() => addStepToFlow(step.id)}>
              Add {step.id}
            </button>
          ))}
          <button>Ignore</button>
        </div>
      ) : null}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_event, node) => setSelectedNode(node.id)}
        onConnect={onConnect}
        fitView
        snapToGrid
        snapGrid={[16, 16]}
      >
        <Background color="rgba(255,255,255,0.09)" gap={24} variant={BackgroundVariant.Dots} />
        <MiniMap pannable zoomable nodeColor="#38BDF8" maskColor="rgba(11, 15, 20, 0.78)" />
        <Controls />
      </ReactFlow>
    </div>
  );
}
