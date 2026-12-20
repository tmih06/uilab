import { getBoardMeta } from "@/lib/boards";
import type { BoardDefinition, BoardFrame } from "@/lib/boards";
import { dashboardFrames } from "./dashboard";

/**
 * Frame content per board slug. To add a board:
 * 1. Add its metadata to `boards` in `@/lib/boards`.
 * 2. Create `src/boards/<slug>.tsx` exporting its frames.
 * 3. Add one entry to this map.
 * The route, index page, layers panel and inspector pick it up from here.
 */
interface FramesBySlug {
  [slug: string]: Array<BoardFrame> | undefined;
}

const framesBySlug: FramesBySlug = {
  dashboard: dashboardFrames,
};

export function framesBySlugCount(slug: string): number {
  return framesBySlug[slug]?.length ?? 0;
}

export function getBoard(slug: string): BoardDefinition | undefined {
  const meta = getBoardMeta(slug);
  const frames = framesBySlug[slug];
  if (!meta || !frames) {
    return undefined;
  }
  return { ...meta, frames };
}
