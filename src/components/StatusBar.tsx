import { G, Icon } from "../icons";
import type { ViewMode } from "../types";

interface Props {
  count: number;
  selectedCount: number;
  selectedSize?: string | null;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
}

export function StatusBar({ count, selectedCount, selectedSize, mode, onMode }: Props) {
  return (
    <footer className="statusbar">
      <span className="status-text">
        {selectedCount > 0
          ? `${selectedCount} item dipilih${selectedSize ? ` · ${selectedSize}` : ""}`
          : `${count} item`}
      </span>
      <div className="status-right">
        <button
          type="button"
          className={"view-toggle" + (mode !== "list" && mode !== "details" && mode !== "tiles" && mode !== "content" ? " active" : "")}
          title="Ikon sedang"
          onClick={() => onMode("medium")}
        >
          <Icon g={G.grid} size={14} />
        </button>
        <button
          type="button"
          className={"view-toggle" + (mode === "list" || mode === "details" || mode === "content" ? " active" : "")}
          title="Detail"
          onClick={() => onMode("details")}
        >
          <Icon g={G.details} size={14} />
        </button>
      </div>
    </footer>
  );
}
