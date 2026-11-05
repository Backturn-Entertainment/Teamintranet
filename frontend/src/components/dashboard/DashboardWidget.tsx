import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react";
import { EyeOff, GripVertical, Move } from "lucide-react";
import {
  DASHBOARD_COLUMNS,
  DASHBOARD_GAP,
  DASHBOARD_ROW_UNIT,
  widgetMinHeight,
  type DashboardWidgetLayout
} from "../../lib/dashboardLayout";

interface DashboardWidgetProps {
  layout: DashboardWidgetLayout;
  label: string;
  editing: boolean;
  dragging: boolean;
  dropTarget: boolean;
  gridRef: RefObject<HTMLDivElement | null>;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onHide: () => void;
  onResize: (w: number, h: number) => void;
  children: ReactNode;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Rahmen eines Dashboard-Bereichs inklusive Bearbeitungsleiste und Größen-Griff. */
export function DashboardWidget({
  layout,
  label,
  editing,
  dragging,
  dropTarget,
  gridRef,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onHide,
  onResize,
  children
}: DashboardWidgetProps) {
  const startResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const grid = gridRef.current;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const column = (rect.width - DASHBOARD_GAP * (DASHBOARD_COLUMNS - 1)) / DASHBOARD_COLUMNS;
    const startX = event.clientX;
    const startY = event.clientY;
    const startW = layout.w;
    const startH = layout.h;

    const move = (moveEvent: PointerEvent) => {
      const nextW = clamp(startW + Math.round((moveEvent.clientX - startX) / (column + DASHBOARD_GAP)), 3, DASHBOARD_COLUMNS);
      const nextH = clamp(startH + Math.round((moveEvent.clientY - startY) / (DASHBOARD_ROW_UNIT + DASHBOARD_GAP)), 2, 8);
      onResize(nextW, nextH);
    };
    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      document.body.classList.remove("is-resizing-widget");
    };

    document.body.classList.add("is-resizing-widget");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
  };

  const classes = [
    "dashboard-widget",
    editing ? "is-editing" : "",
    dragging ? "is-dragging" : "",
    dropTarget ? "is-drop-target" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={classes}
      style={{ gridColumn: `span ${layout.w}`, minHeight: widgetMinHeight(layout.h) }}
      draggable={editing}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", layout.id);
        onDragStart();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        onDragOver();
      }}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      onDragEnd={onDragEnd}
    >
      {editing && (
        <div className="widget-chrome">
          <span className="widget-chrome-grip" aria-hidden="true"><GripVertical size={13} /></span>
          <span className="widget-chrome-title">{label}</span>
          <span className="widget-chrome-size">{layout.w}×{layout.h}</span>
          <button type="button" className="widget-chrome-hide" onClick={onHide}>
            <EyeOff size={12} /> Ausblenden
          </button>
        </div>
      )}

      <div className="widget-body">{children}</div>

      {editing && (
        <button
          type="button"
          className="widget-resize"
          aria-label={`${label} größer oder kleiner ziehen`}
          onPointerDown={startResize}
        >
          <Move size={11} />
        </button>
      )}
    </article>
  );
}
