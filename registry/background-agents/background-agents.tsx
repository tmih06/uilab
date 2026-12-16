// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowUpRight,
  Check,
  CircleNotch,
  Clock,
  Pause,
  Play,
  Prohibit,
  X,
} from "@phosphor-icons/react";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useId, useState } from "react";
import type { KeyboardEvent } from "react";
import { Button, IconButton, Pressable } from "@/components/ui/action-button";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { TextMorph } from "@/components/ui/text-morph";
import { StatusPill } from "@/components/ui/status-pill";
import type { StatusTone } from "@/components/ui/status-pill";
import { Shell } from "@/components/ui/surface";
import { EASE_IN_OUT, enter, instant } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type AgentStatus =
  | "queued"
  | "running"
  | "waiting"
  | "paused"
  | "done"
  | "failed"
  | "cancelled";

export type BackgroundAgent = {
  id: string;
  name: string;
  task: string;
  status: AgentStatus;
  /** 0–1 */
  progress: number;
  /** What the agent is doing right now. */
  action?: string;
  /** Time spent so far. */
  elapsedMs: number;
};

export type BackgroundAgentsSkeletonOptions = {
  /** Number of agent tile or avatar placeholders before the real cardinality is known. */
  count?: number;
};

export type BackgroundAgentsProps = {
  /** Pass null while the agents are loading. */
  data: Array<BackgroundAgent> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: BackgroundAgentsSkeletonOptions;
  /** `grid` shows a tile per agent; `dock` is a row of avatars that expands. */
  layout?: "grid" | "dock";
  onPause?: (agent: BackgroundAgent) => void;
  onResume?: (agent: BackgroundAgent) => void;
  onOpen?: (agent: BackgroundAgent) => void;
  onCancel?: (agent: BackgroundAgent) => void;
  /** Called from the Review action of an agent waiting for input. Falls back to `onOpen`. */
  onReview?: (agent: BackgroundAgent) => void;
  /** Controlled dock selection; `null` collapses the strip. */
  selectedId?: string | null;
  onSelect?: (agent: BackgroundAgent | null) => void;
  /** UI strings, for translating the panel. */
  labels?: Partial<BackgroundAgentsLabels>;
  className?: string;
};

type AgentAction = "pause" | "resume" | "open" | "cancel" | "review";

export type BackgroundAgentsLabels = {
  /** Screen-reader announcement while the agents are loading. */
  loading: string;
  status: Record<AgentStatus, string>;
  region: string;
  /** Screen-reader name of the dock's avatar row. */
  agents: string;
  review: string;
  /** Screen-reader names of the icon buttons. */
  action: Record<Exclude<AgentAction, "review">, (name: string) => string>;
  /** Announced after an action. */
  announce: Record<AgentAction, (name: string) => string>;
  /** Screen-reader name of a tile; `percent` is 0–100. */
  card: (name: string, status: string, percent: number) => string;
};

const defaultLabels: BackgroundAgentsLabels = {
  loading: "Loading background agents",
  status: {
    queued: "Queued",
    running: "Running",
    waiting: "Needs review",
    paused: "Paused",
    done: "Done",
    failed: "Failed",
    cancelled: "Cancelled",
  },
  region: "Background agents",
  agents: "Agents",
  review: "Review",
  action: {
    pause: (name) => `Pause ${name}`,
    resume: (name) => `Resume ${name}`,
    open: (name) => `Open ${name}`,
    cancel: (name) => `Cancel ${name}`,
  },
  announce: {
    review: (name) => `Reviewing ${name}`,
    pause: (name) => `Paused ${name}`,
    resume: (name) => `Resumed ${name}`,
    open: (name) => `Opened ${name}`,
    cancel: (name) => `Cancelled ${name}`,
  },
  card: (name, status, percent) => `${name}, ${status}, ${percent}%`,
};

const Labels = createContext(defaultLabels);

/** The "open" arrow points to the end side, so it flips in RTL. */
const flipArrow = "rtl:[&_svg]:-scale-x-100";

// Shape icons are filled; line glyphs (check, cross, arrow) read better bold.
const filled = new Set<unknown>([Clock, Pause, Prohibit]);
const statuses: Record<
  AgentStatus,
  { icon?: PhosphorIcon; tone: StatusTone; fill: string; badge: string }
> = {
  queued: {
    icon: Clock,
    tone: "neutral",
    fill: "bg-tint-soft",
    badge: "bg-surface-raised text-muted-foreground",
  },
  running: {
    tone: "brand",
    fill: "bg-brand/[0.13]",
    badge: "bg-brand text-brand-foreground",
  },
  waiting: {
    icon: ArrowUpRight,
    tone: "warning",
    fill: "bg-warning/[0.14]",
    badge: "bg-warning text-white",
  },
  paused: {
    icon: Pause,
    tone: "neutral",
    fill: "bg-tint",
    badge: "bg-surface-raised text-foreground",
  },
  done: {
    icon: Check,
    tone: "positive",
    fill: "bg-positive/[0.12]",
    badge: "bg-positive text-white",
  },
  failed: {
    icon: X,
    tone: "negative",
    fill: "bg-negative/[0.12]",
    badge: "bg-negative text-white",
  },
  cancelled: {
    icon: Prohibit,
    tone: "neutral",
    fill: "bg-tint-faint",
    badge: "bg-surface-raised text-muted-foreground",
  },
};

// Movement on screen: a short spring with no bounce. Swaps: strong ease-out, exits faster.
const spring = { type: "spring", duration: 0.35, bounce: 0 } as const;
const leave = { duration: 0.12, ease: enter.ease };
const finished = (s: AgentStatus) => s === "done" || s === "failed" || s === "cancelled";
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
const formatElapsed = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The tinted level that rises with progress. */
function Fill({ agent, horizontal }: { agent: BackgroundAgent; horizontal?: boolean }) {
  const level = Math.min(Math.max(agent.progress, 0), 1);
  // Clip instead of width/height (no layout work) or scale (would skew the stripes).
  return (
    <motion.span
      aria-hidden="true"
      initial={false}
      animate={{
        clipPath: horizontal
          ? `inset(0 ${(1 - level) * 100}% 0 0)`
          : `inset(${(1 - level) * 100}% 0 0 0)`,
      }}
      transition={spring}
      className={cn(
        // A horizontal level fills from the start side, so it mirrors in RTL.
        horizontal && "rtl:-scale-x-100",
        "absolute inset-0 bg-[image:repeating-linear-gradient(-45deg,rgb(255_255_255/0.1)_0_3px,transparent_3px_7px)] transition-colors duration-300 dark:bg-[image:repeating-linear-gradient(-45deg,rgb(255_255_255/0.035)_0_3px,transparent_3px_7px)]",
        statuses[agent.status].fill,
      )}
    />
  );
}

function AgentPill({ status }: { status: AgentStatus }) {
  const { icon, tone } = statuses[status];
  const labels = useContext(Labels);
  return (
    <StatusPill
      size="sm"
      tone={tone}
      icon={icon}
      iconWeight={icon && filled.has(icon) ? "fill" : "bold"}
      className={icon === ArrowUpRight ? flipArrow : undefined}
    >
      {labels.status[status]}
    </StatusPill>
  );
}

function Ticker({ text }: { text?: string }) {
  return (
    <span className="relative block h-4 overflow-hidden font-mono text-xs text-muted-foreground rtl:font-sans">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text ?? ""}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: enter }}
          exit={{ y: -14, opacity: 0, transition: leave }}
          className="block truncate"
        >
          {text ?? "—"}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function BackgroundAgents({
  data,
  loading = false,
  skeleton,
  ...props
}: BackgroundAgentsProps) {
  const scaffoldLabels = useLabels("background-agents", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <BackgroundAgentsLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <BackgroundAgentsSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <BackgroundAgentsLoaded {...props} data={data} />;
}

function BackgroundAgentsLoaded({
  data,
  layout = "grid",
  onPause,
  onResume,
  onOpen,
  onCancel,
  onReview,
  selectedId,
  onSelect,
  labels: labelOverrides,
  className,
}: Omit<BackgroundAgentsProps, "data" | "loading" | "skeleton"> & {
  data: Array<BackgroundAgent>;
}) {
  const labels = useLabels("background-agents", defaultLabels, labelOverrides);
  const base = useId();
  const [announcement, setAnnouncement] = useState("");
  const [picked, setPicked] = useState<string | null>(data[0]?.id ?? null);
  const selected = selectedId !== undefined ? selectedId : picked;
  const current = data.find((a) => a.id === selected) ?? null;

  const act = (
    agent: BackgroundAgent,
    action: AgentAction,
    cb?: (a: BackgroundAgent) => void,
  ) => {
    setAnnouncement(labels.announce[action](agent.name));
    cb?.(agent);
  };

  const actions = (agent: BackgroundAgent) => {
    const quiet =
      "size-7 bg-surface-raised hover:bg-surface-raised hover:text-foreground";
    if (agent.status === "waiting") {
      return (
        <Button
          onClick={() => act(agent, "review", onReview ?? onOpen)}
          className={cn(
            "h-7 flex-row-reverse gap-1 bg-warning px-3 text-xs text-white hover:bg-warning/90",
            flipArrow,
          )}
          icon={ArrowUpRight}
          iconWeight="bold"
        >
          {labels.review}
        </Button>
      );
    }
    return (
      <span className="flex items-center gap-1">
        {agent.status === "running" && onPause && (
          <IconButton
            icon={Pause}
            label={labels.action.pause(agent.name)}
            onClick={() => act(agent, "pause", onPause)}
            className={quiet}
          />
        )}
        {agent.status === "paused" && onResume && (
          <IconButton
            icon={Play}
            label={labels.action.resume(agent.name)}
            onClick={() => act(agent, "resume", onResume)}
            className={quiet}
          />
        )}
        {onOpen && (
          <IconButton
            icon={ArrowUpRight}
            iconWeight="bold"
            label={labels.action.open(agent.name)}
            onClick={() => act(agent, "open", onOpen)}
            className={cn(quiet, flipArrow)}
          />
        )}
        {!finished(agent.status) && onCancel && (
          <IconButton
            icon={X}
            iconWeight="bold"
            label={labels.action.cancel(agent.name)}
            onClick={() => act(agent, "cancel", onCancel)}
            className={quiet}
          />
        )}
      </span>
    );
  };

  // Arrow-key moves swap instantly; clicks animate.
  const [keyboard, setKeyboard] = useState(false);
  const select = (agent: BackgroundAgent | null, viaKeyboard = false) => {
    setKeyboard(viaKeyboard);
    setPicked(agent?.id ?? null);
    onSelect?.(agent);
  };

  const onDockKey = (e: KeyboardEvent, index: number) => {
    // The arrow toward the end side moves forward: right in LTR, left in RTL.
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const next = e.key === forward ? index + 1 : e.key === back ? index - 1 : null;
    if (next === null || !data[next]) {
      return;
    }
    e.preventDefault();
    select(data[next], true);
    document.getElementById(`${base}-tab-${data[next].id}`)?.focus();
  };

  return (
    <Labels.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <Shell aria-label={labels.region} className={cn("max-w-xl", className)}>
          {layout === "grid" ? (
            <ul className="grid grid-cols-1 gap-1.5 @md:grid-cols-2">
              {data.map((agent, i) => (
                <motion.li
                  key={agent.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...enter, delay: i * 0.04 }}
                >
                  <article
                    aria-label={labels.card(
                      agent.name,
                      labels.status[agent.status],
                      Math.round(agent.progress * 100),
                    )}
                    className={cn(
                      "group relative flex h-full min-h-40 flex-col overflow-hidden rounded-2xl bg-surface-inset p-3.5",
                      agent.status === "cancelled" && "opacity-60",
                    )}
                  >
                    <Fill agent={agent} />
                    <div className="relative flex items-start justify-between gap-2">
                      <p className="min-w-0 text-sm font-medium">{agent.name}</p>
                      <AgentPill status={agent.status} />
                    </div>
                    <p className="relative mt-1 line-clamp-2 text-[0.8125rem] text-muted-foreground">
                      {agent.task}
                    </p>
                    <div className="relative mt-auto pt-4">
                      <Ticker text={agent.action} />
                      <div className="mt-2 flex h-7 items-center justify-between gap-2">
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          <TextMorph value={formatElapsed(agent.elapsedMs)} /> ·{" "}
                          <TextMorph value={`${Math.round(agent.progress * 100)}%`} />
                        </span>
                        <span
                          className={cn(
                            "transition-opacity duration-150",
                            agent.status !== "waiting" &&
                              "pointer-events-none opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
                          )}
                        >
                          {actions(agent)}
                        </span>
                      </div>
                    </div>
                  </article>
                </motion.li>
              ))}
            </ul>
          ) : (
            <>
              <div
                role="tablist"
                aria-label={labels.agents}
                className="flex flex-wrap gap-1 p-1"
              >
                {data.map((agent, i) => {
                  const { icon: Icon, badge } = statuses[agent.status];
                  const label = labels.status[agent.status];
                  const isSelected = agent.id === current?.id;
                  return (
                    <Pressable
                      key={agent.id}
                      id={`${base}-tab-${agent.id}`}
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`${base}-panel`}
                      aria-label={`${agent.name}, ${label}`}
                      tabIndex={isSelected || (!current && i === 0) ? 0 : -1}
                      onClick={() => select(isSelected ? null : agent)}
                      onKeyDown={(e) => onDockKey(e, i)}
                      className="relative rounded-full p-1 outline-none focus-visible:bg-tint-strong active:scale-[0.95]"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId={`${base}-dock`}
                          transition={keyboard ? instant : spring}
                          className="absolute inset-0 rounded-full bg-surface-raised"
                        />
                      )}
                      <span className="relative flex size-10 items-center justify-center overflow-hidden rounded-full bg-surface-inset text-xs font-medium">
                        <Fill agent={agent} />
                        <span className="relative">{initials(agent.name)}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute end-0.5 bottom-0.5 flex size-4 items-center justify-center rounded-full",
                          badge,
                        )}
                      >
                        {Icon ? (
                          <Icon
                            weight={filled.has(Icon) ? "fill" : "bold"}
                            className={cn(
                              "size-2.5",
                              Icon === ArrowUpRight && "rtl:-scale-x-100",
                            )}
                            strokeWidth={3}
                          />
                        ) : (
                          <CircleNotch
                            weight="bold"
                            className="size-2.5 animate-spin motion-reduce:animate-none"
                          />
                        )}
                      </span>
                    </Pressable>
                  );
                })}
              </div>
              <AnimatePresence initial={false}>
                {current && (
                  <motion.div
                    key="strip"
                    id={`${base}-panel`}
                    role="tabpanel"
                    aria-labelledby={`${base}-tab-${current.id}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1, transition: spring }}
                    exit={{
                      height: 0,
                      opacity: 0,
                      transition: { duration: 0.18, ease: EASE_IN_OUT },
                    }}
                    className="overflow-hidden"
                  >
                    <div className="relative mt-1 overflow-hidden rounded-2xl bg-surface-inset p-3.5">
                      <Fill agent={current} horizontal />
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                          key={current.id}
                          initial={keyboard ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0, transition: enter }}
                          exit={{ opacity: 0, transition: keyboard ? instant : leave }}
                          className="relative"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 truncate text-sm font-medium">
                              {current.name}
                            </p>
                            <AgentPill status={current.status} />
                          </div>
                          <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                            {current.task}
                          </p>
                          <div className="mt-3 flex items-center gap-3">
                            <span className="min-w-0 flex-1">
                              <Ticker text={current.action} />
                            </span>
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              <TextMorph value={formatElapsed(current.elapsedMs)} /> ·{" "}
                              <TextMorph
                                value={`${Math.round(current.progress * 100)}%`}
                              />
                            </span>
                            {actions(current)}
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </Shell>
      </MotionConfig>
    </Labels.Provider>
  );
}

const agentNameWidths = ["w-28", "w-36", "w-24", "w-32"];
const agentTaskWidths = ["w-11/12", "w-4/5", "w-full", "w-2/3"];

function AgentTileSkeleton({ index }: { index: number }) {
  return (
    <div className="flex min-h-40 flex-col overflow-hidden rounded-2xl bg-surface-inset p-3.5">
      <div className="flex items-start justify-between gap-2">
        <Skeleton
          className={cn("h-3.5", agentNameWidths[index % agentNameWidths.length])}
        />
        <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
      </div>
      <div className="mt-2 flex flex-col gap-1.5">
        <Skeleton
          className={cn("h-2.5", agentTaskWidths[index % agentTaskWidths.length])}
        />
        <Skeleton className="h-2.5 w-3/5" />
      </div>
      <div className="mt-auto pt-4">
        <Skeleton className="h-3 w-3/5" />
        <div className="mt-2 flex h-7 items-center justify-between gap-2">
          <Skeleton className="h-2.5 w-16" />
          <div className="flex items-center gap-1">
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="size-7 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function AgentDockAvatarSkeleton() {
  return (
    <div className="relative size-12 p-1">
      <Skeleton className="size-10 rounded-full" />
      <Skeleton className="absolute end-0.5 bottom-0.5 size-4 rounded-full" />
    </div>
  );
}

function AgentDockDetailSkeleton() {
  return (
    <div className="mt-1 overflow-hidden rounded-2xl bg-surface-inset p-3.5">
      <div className="flex items-start justify-between gap-2">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
      </div>
      <Skeleton className="mt-1.5 h-2.5 w-4/5" />
      <div className="mt-3 flex items-center gap-3">
        <Skeleton className="h-3 min-w-0 flex-1" />
        <Skeleton className="h-2.5 w-16 shrink-0" />
        <div className="flex items-center gap-1">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="size-7 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function BackgroundAgentsSkeleton({
  data,
  layout = "grid",
  selectedId,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<BackgroundAgentsProps, "loading">) {
  const labels = useLabels("background-agents", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.length ?? 4;
  // Uncontrolled and controlled selections both reserve the dock detail shape;
  // only an explicit null means the loaded dock is collapsed.
  const expanded = selectedId !== null;

  return (
    <Shell aria-label={labels.region} className={cn("max-w-xl", className)}>
      {layout === "grid" ? (
        <SkeletonGroup
          label={labels.loading}
          className="grid grid-cols-1 gap-1.5 @md:grid-cols-2"
        >
          {Array.from({ length: count }, (_, i) => (
            <AgentTileSkeleton key={i} index={i} />
          ))}
        </SkeletonGroup>
      ) : (
        <SkeletonGroup label={labels.loading}>
          <div className="flex flex-wrap gap-1 p-1">
            {Array.from({ length: count }, (_, i) => (
              <AgentDockAvatarSkeleton key={i} />
            ))}
          </div>
          {expanded && <AgentDockDetailSkeleton />}
        </SkeletonGroup>
      )}
    </Shell>
  );
}
