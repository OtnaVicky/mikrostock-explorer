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
          title="Ikon besar"
          onClick={() => onMode("large")}
        >
          <Icon g={G.grid} size={14} />
        </button>
        <button
          type="button"
          className={"view-toggle" + (mode === "list" || mode === "details" || mode === "content" ? " active" : "")}
          title="Daftar"
          onClick={() => onMode("list")}
        >
          <Icon g={G.list} size={14} />
        </button>
      </div>
    </footer>
  );
}
