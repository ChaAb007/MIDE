import { Bell, ClipboardList, CircleHelp, FileText, Settings, SlidersHorizontal, UserCircle } from "lucide-react";
import { useWorkspaceStore } from "../store/workspaceStore";

export function Header() {
  const metadata = useWorkspaceStore((state) => state.metadata);
  const autoSaveMode = useWorkspaceStore((state) => state.autoSaveMode);
  const statusMessage = useWorkspaceStore((state) => state.statusMessage);
  const inspectorOpen = useWorkspaceStore((state) => state.layout.inspectorOpen);
  const setInspector = useWorkspaceStore((state) => state.setInspector);

  return (
    <header className="top-header">
      <div className="brand">
        <span className="brand-mark">Meridian Studio</span>
        <span className="ide-badge">IDE</span>
      </div>
      <nav className="breadcrumbs" aria-label="Workspace breadcrumbs">
        <span>My Agents</span>
        <span className="breadcrumb-separator">&gt;</span>
        <span>{metadata?.name ?? "No Workspace"}</span>
        <span className="breadcrumb-separator">&gt;</span>
        <span>{metadata?.version ?? "v1.0.0"}</span>
      </nav>
      <div className="header-actions">
        <div className="inspector-toolbar" aria-label="Inspector sections">
          <button className={inspectorOpen === "properties" ? "active" : ""} onClick={() => setInspector("properties")}>
            <SlidersHorizontal size={14} />
            Properties
          </button>
          <button className={inspectorOpen === "config" ? "active" : ""} onClick={() => setInspector("config")}>
            <ClipboardList size={14} />
            Config
          </button>
          <button className={inspectorOpen === "schema" ? "active" : ""} onClick={() => setInspector("schema")}>
            <FileText size={14} />
            Schema
          </button>
        </div>
        <span className="header-status">{statusMessage}</span>
        <span className="auto-save-badge">Auto Save: {autoSaveMode === "afterDelay" ? "Delay" : autoSaveMode}</span>
        <button aria-label="Notifications">
          <Bell size={18} />
        </button>
        <button aria-label="Settings">
          <Settings size={18} />
        </button>
        <button aria-label="Help">
          <CircleHelp size={18} />
        </button>
        <button aria-label="User profile">
          <UserCircle size={22} />
        </button>
      </div>
    </header>
  );
}
