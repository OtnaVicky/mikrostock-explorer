import { G, Icon } from "../icons";
import type { TranslateFn } from "../i18n";
import type { ViewMode } from "../types";

interface Props {
  count: number;
  selectedCount: number;
  selectedSize?: string | null;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
  t: TranslateFn;
}

export function StatusBar({ count, selectedCount, selectedSize, mode, onMode, t }: Props) {
  return (
    <footer className="statusbar">
      <span className="status-text">
        {selectedCount > 0
          ? `${t("status_selected", { count: selectedCount })}${selectedSize ? ` · ${selectedSize}` : ""}`
          : t("status_items", { count })}
      </span>
      <div className="status-right">
        <button
          type="button"
          className={"view-toggle" + (mode !== "list" && mode !== "details" && mode !== "tiles" && mode !== "content" ? " active" : "")}
          title={t("view_medium")}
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
