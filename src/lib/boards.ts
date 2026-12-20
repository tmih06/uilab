import type { ReactNode } from "react";

/**
 * Design boards: full-screen OpenPencil grounds at /boards/<slug>.
 *
 * A board is not a catalog component — it is a canvas holding several frames
 * composed from registry components. Metadata lives here (site code, so the
 * boards index and routes stay server-safe); frame content lives in
 * `src/boards/<slug>.tsx` and is wired in `src/boards/index.ts`.
 */
export type BoardMeta = {
  slug: string;
  name: string;
  description: string;
};

/** Placement of one frame on a board, in unscaled board coordinates. */
export type BoardFrameMeta = {
  id: string;
  label: string;
  description?: string;
  x: number;
  y: number;
  width: number;
  /** Estimated design height, used to size the board bounds for fit/zoom. */
  height: number;
  minWidth?: number;
};

export type BoardFrame = BoardFrameMeta & { content: ReactNode };

export type BoardDefinition = BoardMeta & { frames: Array<BoardFrame> };

export const boards: Array<BoardMeta> = [
  {
    slug: "dashboard",
    name: "Dashboard",
    description:
      "A product dashboard composed from registry components — overview screen, foundations shelf, and a compact mobile view on one canvas.",
  },
];

export function getBoardMeta(slug: string): BoardMeta | undefined {
  return boards.find((board) => board.slug === slug);
}

export function getBoardNeighbors(slug: string) {
  const index = boards.findIndex((board) => board.slug === slug);
  if (index === -1) {
    return {};
  }
  return {
    prev: index > 0 ? boards[index - 1] : undefined,
    next: index < boards.length - 1 ? boards[index + 1] : undefined,
  };
}
