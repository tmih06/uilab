"use client";

import { Suspense } from "react";
import type { ReactNode } from "react";
import { lazyNull } from "@/lib/lazy";
import type { PreloadableComponent } from "@/lib/lazy";
import type { PlaygroundValues } from "@/lib/playground";

/** Languages the demo content is written in; others fall back to English. */
export type DemoLocale = "en" | "ar";

export type DemoProps = {
  variant?: string;
  /** Picks the demo's own content; component strings come from the provider. */
  locale?: DemoLocale;
  autoplay?: boolean;
  /**
   * Live control values from the detail page's playground. Demos that map
   * them read the ones they know; the rest ignore the prop. Absent on card
   * thumbnails and in the quick view, where demos render as before.
   */
  playground?: PlaygroundValues;
};

/** Catalog-slug lookup for the demos below: keys are runtime strings, so the
 * contract is a named registry type rather than an inline open Record. */
interface DemoRegistry {
  [slug: string]: PreloadableComponent<DemoProps>;
}

// One lazy chunk per component, so a page only ships the demos it shows.
const demos: DemoRegistry = {
  surface: lazyNull(() => import("@registry/surface/demo")),
  field: lazyNull(() => import("@registry/field/demo")),
  "list-row": lazyNull(() => import("@registry/list-row/demo")),
  "scroll-area": lazyNull(() => import("@registry/scroll-area/demo")),
  "action-button": lazyNull(() => import("@registry/action-button/demo")),
  "choice-controls": lazyNull(() => import("@registry/choice-controls/demo")),
  "status-pill": lazyNull(() => import("@registry/status-pill/demo")),
  "segmented-control": lazyNull(() => import("@registry/segmented-control/demo")),
  "progress-bar": lazyNull(() => import("@registry/progress-bar/demo")),
  "text-morph": lazyNull(() => import("@registry/text-morph/demo")),
  "text-field": lazyNull(() => import("@registry/text-field/demo")),
  "tooltip-hint": lazyNull(() => import("@registry/tooltip-hint/demo")),
  "streaming-message": lazyNull(() => import("@registry/streaming-message/demo")),
  "agent-composer": lazyNull(() => import("@registry/agent-composer/demo")),
  "tool-approval-queue": lazyNull(() => import("@registry/tool-approval-queue/demo")),
  "tool-call-block": lazyNull(() => import("@registry/tool-call-block/demo")),
  "background-agents": lazyNull(() => import("@registry/background-agents/demo")),
  "run-trace": lazyNull(() => import("@registry/run-trace/demo")),
  "context-window-meter": lazyNull(() => import("@registry/context-window-meter/demo")),
  "agent-question": lazyNull(() => import("@registry/agent-question/demo")),
  "agent-status": lazyNull(() => import("@registry/agent-status/demo")),
  "file-changes": lazyNull(() => import("@registry/file-changes/demo")),
  "terminal-output": lazyNull(() => import("@registry/terminal-output/demo")),
  "memory-panel": lazyNull(() => import("@registry/memory-panel/demo")),
  "usage-summary": lazyNull(() => import("@registry/usage-summary/demo")),
  "message-branches": lazyNull(() => import("@registry/message-branches/demo")),
  "response-feedback": lazyNull(() => import("@registry/response-feedback/demo")),
  "mcp-servers": lazyNull(() => import("@registry/mcp-servers/demo")),
  "checkpoint-timeline": lazyNull(() => import("@registry/checkpoint-timeline/demo")),
  "eval-results": lazyNull(() => import("@registry/eval-results/demo")),
  "rate-limits": lazyNull(() => import("@registry/rate-limits/demo")),
  "chat-thread": lazyNull(() => import("@registry/chat-thread/demo")),
  "user-message": lazyNull(() => import("@registry/user-message/demo")),
  "conversation-list": lazyNull(() => import("@registry/conversation-list/demo")),
  "prompt-suggestions": lazyNull(() => import("@registry/prompt-suggestions/demo")),
  "attachment-preview": lazyNull(() => import("@registry/attachment-preview/demo")),
  "code-block": lazyNull(() => import("@registry/code-block/demo")),
  "source-list": lazyNull(() => import("@registry/source-list/demo")),
  "chart-card": lazyNull(() => import("@registry/chart-card/demo")),
  "dot-histogram": lazyNull(() => import("@registry/dot-histogram/demo")),
  "tick-gauge": lazyNull(() => import("@registry/tick-gauge/demo")),
  "mirror-strips": lazyNull(() => import("@registry/mirror-strips/demo")),
  "radial-dots": lazyNull(() => import("@registry/radial-dots/demo")),
  "match-field": lazyNull(() => import("@registry/match-field/demo")),
  "radar-chart": lazyNull(() => import("@registry/radar-chart/demo")),
  "lap-timer": lazyNull(() => import("@registry/lap-timer/demo")),
  "eval-race": lazyNull(() => import("@registry/eval-race/demo")),
  "tool-call-graph": lazyNull(() => import("@registry/tool-call-graph/demo")),
  "deploy-timeline": lazyNull(() => import("@registry/deploy-timeline/demo")),
  "delivery-heatmap": lazyNull(() => import("@registry/delivery-heatmap/demo")),
  "clause-playbook": lazyNull(() => import("@registry/clause-playbook/demo")),
  "tone-rewrite": lazyNull(() => import("@registry/tone-rewrite/demo")),
  "inbox-cleanup": lazyNull(() => import("@registry/inbox-cleanup/demo")),
  "renewal-rings": lazyNull(() => import("@registry/renewal-rings/demo")),
  "voice-session": lazyNull(() => import("@registry/voice-session/demo")),
  "model-picker": lazyNull(() => import("@registry/model-picker/demo")),
  "message-log": lazyNull(() => import("@registry/message-log/demo")),
  "diverging-bars": lazyNull(() => import("@registry/diverging-bars/demo")),
  "blast-radius": lazyNull(() => import("@registry/blast-radius/demo")),
  "iso-bars": lazyNull(() => import("@registry/iso-bars/demo")),
  "hex-density": lazyNull(() => import("@registry/hex-density/demo")),
  "data-table": lazyNull(() => import("@registry/data-table/demo")),
  "stat-grid": lazyNull(() => import("@registry/stat-grid/demo")),
  "form-card": lazyNull(() => import("@registry/form-card/demo")),
  "result-carousel": lazyNull(() => import("@registry/result-carousel/demo")),
  "slot-picker": lazyNull(() => import("@registry/slot-picker/demo")),
  "confirmation-card": lazyNull(() => import("@registry/confirmation-card/demo")),
  "json-viewer": lazyNull(() => import("@registry/json-viewer/demo")),
  "artifact-panel": lazyNull(() => import("@registry/artifact-panel/demo")),
  "action-menu": lazyNull(() => import("@registry/action-menu/demo")),
  "popover-panel": lazyNull(() => import("@registry/popover-panel/demo")),
  "modal-sheet": lazyNull(() => import("@registry/modal-sheet/demo")),
  toast: lazyNull(() => import("@registry/toast/demo")),
  "select-field": lazyNull(() => import("@registry/select-field/demo")),
  "tab-panels": lazyNull(() => import("@registry/tab-panels/demo")),
  disclosure: lazyNull(() => import("@registry/disclosure/demo")),
  "agent-avatar": lazyNull(() => import("@registry/agent-avatar/demo")),
  "loading-skeleton": lazyNull(() => import("@registry/loading-skeleton/demo")),
  "range-slider": lazyNull(() => import("@registry/range-slider/demo")),
  "color-picker": lazyNull(() => import("@registry/color-picker/demo")),
  "key-hint": lazyNull(() => import("@registry/key-hint/demo")),
  "keystroke-tracker": lazyNull(() => import("@registry/keystroke-tracker/demo")),
  loader: lazyNull(() => import("@registry/loader/demo")),
  "empty-state": lazyNull(() => import("@registry/empty-state/demo")),
  "date-field": lazyNull(() => import("@registry/date-field/demo")),
  "drop-zone": lazyNull(() => import("@registry/drop-zone/demo")),
  "link-pills": lazyNull(() => import("@registry/link-pills/demo")),
  breadcrumb: lazyNull(() => import("@registry/breadcrumb/demo")),
  "table-of-contents": lazyNull(() => import("@registry/table-of-contents/demo")),
  link: lazyNull(() => import("@registry/link/demo")),
  "command-palette": lazyNull(() => import("@registry/command-palette/demo")),
  "sidebar-nav": lazyNull(() => import("@registry/sidebar-nav/demo")),
};

export function loadDemo(slug: string) {
  if (!(slug in demos)) {
    return undefined;
  }
  return demos[slug].preload();
}

export function Demo({
  slug,
  fallback,
  autoplay = false,
  ...props
}: { slug: string; fallback?: ReactNode } & DemoProps) {
  const Component = demos[slug];
  if (!Component) {
    return null;
  }
  if (fallback !== undefined) {
    const LazyComponent = Component.lazyComponent;
    return (
      <Suspense fallback={fallback}>
        <LazyComponent {...props} autoplay={autoplay} />
      </Suspense>
    );
  }
  // A demo starts still and moves when it is used, or when a walkthrough plays it.
  return <Component {...props} autoplay={autoplay} />;
}
