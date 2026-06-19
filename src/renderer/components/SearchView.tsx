import { Filter, Search } from "lucide-react";

export function SearchView() {
  return (
    <section className="panel side-view">
      <div className="panel-titlebar">
        <span>Search</span>
      </div>
      <div className="side-view-body">
        <label className="compact-field">
          Search Files
          <div className="search-box inline">
            <Search size={14} />
            <input placeholder="Search by file name" />
          </div>
        </label>
        <label className="compact-field">
          Search Content
          <textarea placeholder="Search text across the workspace" />
        </label>
        <div className="filter-card">
          <div className="filter-title">
            <Filter size={14} />
            Filters
          </div>
          <input placeholder="File Name" />
          <input placeholder="Folder" />
          <input placeholder="Extension, e.g. py, yml, md" />
          <small>Regex search and replace support are reserved for the next search service iteration.</small>
        </div>
      </div>
    </section>
  );
}
