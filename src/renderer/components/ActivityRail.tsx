import {
  Bug,
  FolderTree,
  Puzzle,
  Search
} from "lucide-react";
import type { ReactNode } from "react";
import type { ActivityId } from "../../shared/types";
import { useWorkspaceStore } from "../store/workspaceStore";

const activities: Array<{
  id: ActivityId;
  label: string;
  icon: ReactNode;
  implemented: boolean;
}> = [
  { id: "explorer", label: "Explorer", icon: <FolderTree size={18} />, implemented: true },
  { id: "search", label: "Search", icon: <Search size={18} />, implemented: true },
  { id: "extensions", label: "Extensions", icon: <Puzzle size={18} />, implemented: true },
  { id: "debug", label: "Debug", icon: <Bug size={18} />, implemented: false }
];

export function ActivityRail() {
  const active = useWorkspaceStore((state) => state.layout.activity);
  const setLayout = useWorkspaceStore((state) => state.setLayout);

  return (
    <nav className="activity-rail" aria-label="Primary sections">
      {activities.map((activity) => (
        <button
          key={activity.id}
          className={active === activity.id ? "active" : ""}
          title={activity.label}
          aria-label={activity.label}
          onClick={() => setLayout({ activity: activity.id })}
        >
          {activity.icon}
          <span>{activity.label}</span>
          {!activity.implemented && <small>Future</small>}
        </button>
      ))}
    </nav>
  );
}
