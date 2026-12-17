import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { DesignBoard } from "@/components/ui/design-board";
import { ChartCard } from "@/components/ui/chart-card";
import { StatGrid } from "@/components/ui/stat-grid";

// A project board: each frame is a composed product artifact, positioned in
// board coordinates. The board owns selection, pan, zoom, snapping and resize.
export function DashboardDesignBoard({ frames }: { frames: DashboardFrames }) {
  return (
    <DesignBoard
      title="Dashboard design system"
      frames={[
        {
          id: "overview",
          title: "Dashboard / Overview",
          kind: "screen",
          x: 0,
          y: 0,
          width: 760,
          content: <DashboardScreen stats={frames.stats} revenue={frames.revenue} />,
        },
        {
          id: "mobile",
          title: "Dashboard / Mobile",
          kind: "screen",
          x: 824,
          y: 40,
          width: 304,
          content: <MobileDashboard stats={frames.stats} />,
        },
      ]}
      onFrameChange={(frame) => saveBoardGeometry(frame.id, frame)}
      onSelectedIdChange={(id) => inspectLayer(id)}
    />
  );
}

// While frames load, pass null explicitly. Keep stale frames and set loading
// when refetching so the existing board stays in place under the skeleton.
export function BoardState({ query }: { query: BoardQuery }) {
  return (
    <DesignBoard
      title="Dashboard design system"
      frames={query.data ? toFrames(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
    />
  );
}`,
  props: [
    {
      name: "frames",
      type: "DesignBoardFrame[] | null",
      required: true,
      description:
        "Artboards in board coordinates. Each carries its composed content; inside the board that content is presentational so the canvas owns selection and dragging. Pass null while loading.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale frames are available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of artboard placeholders.",
    },
    { name: "title", type: "string", description: "Optional header above the canvas." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "selectedId",
      type: "string | null",
      description:
        "Controlled selected artboard. Omit it to let the board manage selection.",
    },
    {
      name: "defaultSelectedId",
      type: "string | null",
      default: "null",
      description: "Initial selection for the uncontrolled board.",
    },
    {
      name: "onSelectedIdChange",
      type: "(id: string | null) => void",
      description:
        "Runs when a layer, artboard label or blank canvas changes the selection.",
    },
    {
      name: "onFrameChange",
      type: "(frame: DesignBoardFrame) => void",
      description:
        "Runs after dragging, keyboard nudging, resizing or inspector editing, with a copy carrying the new x, y and width.",
    },
    {
      name: "labels",
      type: "Partial<DesignBoardLabels>",
      description:
        "Your own toolbar, layer, inspector and screen-reader strings, for translating.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type DesignBoardFrame = {
  id: string;
  title: string;
  x: number;       // board-space pixels at 100% zoom
  y: number;
  width: number;   // height follows the composed content
  minWidth?: number;
  kind?: "screen" | "component" | "system";
  description?: string;
  content: React.ReactNode;
  locked?: boolean; // selectable and inspectable, not movable
};`,
};
