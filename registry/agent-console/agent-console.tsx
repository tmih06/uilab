// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  ChartBar,
  Flask,
  GearSix,
  List,
  Pulse,
  Robot,
  SidebarSimple,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import { Avatar } from "@/components/ui/agent-avatar";
import type { AvatarLabels, AvatarStatus } from "@/components/ui/agent-avatar";
import { BackgroundAgents } from "@/components/ui/background-agents";
import type {
  BackgroundAgent,
  BackgroundAgentsLabels,
} from "@/components/ui/background-agents";
import { ContextWindowMeter } from "@/components/ui/context-window-meter";
import type {
  ContextSegment,
  ContextWindowMeterLabels,
} from "@/components/ui/context-window-meter";
import { EvalResults } from "@/components/ui/eval-results";
import type { EvalResultsLabels, EvalResultsProps } from "@/components/ui/eval-results";
import { RateLimits } from "@/components/ui/rate-limits";
import type { RateLimitsLabels, RateLimitsProps } from "@/components/ui/rate-limits";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel, Shell } from "@/components/ui/surface";
import { RunTrace } from "@/components/ui/run-trace";
import type { RunTraceLabels, TraceSpan } from "@/components/ui/run-trace";
import { StatGrid } from "@/components/ui/stat-grid";
import type { Stat, StatGridLabels } from "@/components/ui/stat-grid";
import { StatusPill, Tag } from "@/components/ui/status-pill";
import { Toaster } from "@/components/ui/toast-stack";
import type { ToasterLabels } from "@/components/ui/toast-stack";
import { ToolApprovalQueue } from "@/components/ui/tool-approval-queue";
import type {
  ToolApprovalQueueLabels,
  ToolApprovalQueueProps,
  ToolApprovalRequest,
} from "@/components/ui/tool-approval-queue";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { UsageSummary } from "@/components/ui/usage-summary";
import type {
  UsageSummaryLabels,
  UsageSummaryProps,
} from "@/components/ui/usage-summary";
import { EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type ConsoleSection = "agents" | "runs" | "evals" | "usage" | "settings";

export type AgentConsoleData = {
  title: string;
  /** Environment tag next to the title, e.g. "prod". */
  environment?: string;
  /** Agents listed in the nav, with their presence. */
  team: Array<{ id: string; name: string; status?: AvatarStatus }>;
  stats: Array<Stat>;
  agents: Array<BackgroundAgent>;
  /** The selected run, shown as a flame graph. */
  run: { name: string; spans: Array<TraceSpan>; elapsedMs: number; failed?: boolean };
  evals: EvalResultsProps["data"];
  usage: UsageSummaryProps["data"];
  limits: RateLimitsProps["data"];
  context: { limit: number; segments: Array<ContextSegment>; model?: string };
  /** An active incident shows a banner and its pending approvals. */
  incident?: {
    title: string;
    description: string;
    approvals: Array<ToolApprovalRequest>;
  };
};

export type AgentConsoleSkeletonOptions = {
  /** Team rows in the sidebar before the real cardinality is known. */
  team?: number;
  /** KPI cards in the stats region before the real cardinality is known. */
  stats?: number;
  /** Agent tiles in the agents region before the real cardinality is known. */
  agents?: number;
};

export type AgentConsoleProps = {
  /** Pass null while the console data is loading. */
  data: AgentConsoleData | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: AgentConsoleSkeletonOptions;
  section?: ConsoleSection;
  onSectionChange?: (section: ConsoleSection) => void;
  onSelectAgent?: (agent: BackgroundAgent) => void;
  onDecide?: ToolApprovalQueueProps["onDecide"];
  onRetryLimits?: () => void;
  onAcknowledge?: () => void;
  /** Intl locale for numbers, money, dates and durations in the widgets. */
  locale?: string;
  labels?: Partial<AgentConsoleLabels>;
  className?: string;
};

export type AgentConsoleLabels = {
  /** Screen-reader announcement while the console is loading. */
  loading: string;
  sections: Record<ConsoleSection, string>;
  /** Sidebar and drawer heading, and the nav's screen-reader name. */
  console: string;
  team: string;
  /** Screen-reader name of the sidebar and the drawer. */
  navigation: string;
  expandSidebar: string;
  collapseSidebar: string;
  openNavigation: string;
  closeNavigation: string;
  close: string;
  incident: string;
  acknowledge: string;
  /** Screen-reader name of the flame graph. */
  trace: (run: string) => string;
  /** Strings of the components inside the screen. */
  avatar?: Partial<AvatarLabels>;
  approvals?: Partial<ToolApprovalQueueLabels>;
  stats?: Partial<StatGridLabels>;
  agents?: Partial<BackgroundAgentsLabels>;
  runTrace?: Partial<RunTraceLabels>;
  evals?: Partial<EvalResultsLabels>;
  usage?: Partial<UsageSummaryLabels>;
  limits?: Partial<RateLimitsLabels>;
  context?: Partial<ContextWindowMeterLabels>;
  toasts?: Partial<ToasterLabels>;
};

const defaultLabels: AgentConsoleLabels = {
  loading: "Loading the console",
  sections: {
    agents: "Agents",
    runs: "Runs",
    evals: "Evals",
    usage: "Usage",
    settings: "Settings",
  },
  console: "Console",
  team: "Team",
  navigation: "Navigation",
  expandSidebar: "Expand sidebar",
  collapseSidebar: "Collapse sidebar",
  openNavigation: "Open navigation",
  closeNavigation: "Close navigation",
  close: "Close",
  incident: "Incident",
  acknowledge: "Acknowledge",
  trace: (run) => `Trace for ${run}`,
};

const sections: Array<{ id: ConsoleSection; icon: Icon }> = [
  { id: "agents", icon: Robot },
  { id: "runs", icon: Pulse },
  { id: "evals", icon: Flask },
  { id: "usage", icon: ChartBar },
  { id: "settings", icon: GearSix },
];

/**
 * A team console for agents in production. Lays out against its own width: from
 * 56rem the nav is a collapsible sidebar, below that it opens as an in-place
 * drawer; from 64rem usage and limits move into a side column. The dashboard is one
 * vertical scroll.
 */
export function AgentConsole({
  data,
  loading = false,
  skeleton,
  ...props
}: AgentConsoleProps) {
  if (loading || data === null) {
    return <AgentConsoleSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <AgentConsoleLoaded {...props} data={data} />;
}

function AgentConsoleLoaded({
  data,
  section: sectionProp,
  onSectionChange,
  onSelectAgent,
  onDecide,
  onRetryLimits,
  onAcknowledge,
  locale,
  labels: labelOverrides,
  className,
}: Omit<AgentConsoleProps, "data" | "loading" | "skeleton"> & {
  data: AgentConsoleData;
}) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const root = useRef<HTMLDivElement>(null);
  // The drawer slides in from the start edge, so it needs the direction when it opens.
  const [rtl, setRtl] = useState(false);
  const [inner, setInner] = useState<ConsoleSection>("agents");
  const section = sectionProp ?? inner;
  const [collapsed, setCollapsed] = useState(false);
  const [instant, setInstant] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const reduce = useReducedMotion();

  const select = (id: ConsoleSection) => {
    setInner(id);
    onSectionChange?.(id);
    setDrawer(false);
  };

  const nav = (compact: boolean) => (
    <nav aria-label={labels.console} className="flex flex-col gap-4">
      <ul className="flex flex-col gap-0.5">
        {sections.map((item) => {
          const active = item.id === section;
          const label = labels.sections[item.id];
          const link = (
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              aria-label={compact ? label : undefined}
              onClick={() => select(item.id)}
              className={cn(
                "flex h-9 w-full items-center gap-3 rounded-xl px-2.5 text-[0.8125rem] font-medium transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.98]",
                active
                  ? "bg-surface-raised text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground",
              )}
            >
              <item.icon weight="fill" className="size-4 shrink-0" aria-hidden="true" />
              {!compact && <span className="truncate">{label}</span>}
            </button>
          );
          return (
            <li key={item.id}>
              {compact ? <Tooltip content={label}>{link}</Tooltip> : link}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-1">
        {!compact && (
          <p className="px-2.5 text-[0.75rem] font-medium text-foreground/40">
            {labels.team}
          </p>
        )}
        {data.team.map((member) => (
          <div key={member.id} className="flex h-9 items-center gap-2.5 px-2">
            <Avatar
              name={member.name}
              kind="agent"
              size="sm"
              status={member.status}
              labels={labels.avatar}
            />
            {!compact && (
              <span className="truncate text-[0.8125rem] text-foreground/75">
                {member.name}
              </span>
            )}
          </div>
        ))}
      </div>
    </nav>
  );

  const side = (
    <>
      <UsageSummary
        data={data.usage}
        locale={locale}
        labels={labels.usage}
        className="max-w-none"
      />
      <RateLimits
        data={data.limits}
        onRetry={onRetryLimits}
        locale={locale}
        labels={labels.limits}
        className="max-w-none"
      />
      <ContextWindowMeter
        data={data.context}
        locale={locale}
        labels={labels.context}
        className="max-w-none"
      />
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        className={cn(
          "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
          className,
        )}
      >
        <motion.aside
          aria-label={labels.navigation}
          initial={false}
          animate={{ width: collapsed ? 64 : 232 }}
          transition={
            instant || reduce ? { duration: 0 } : { duration: 0.25, ease: EASE_OUT }
          }
          className="hidden shrink-0 flex-col gap-4 overflow-x-hidden overflow-y-auto p-3 pe-0 @4xl:flex"
        >
          <div className="flex h-9 items-center justify-between gap-2 px-1">
            {!collapsed && (
              <span className="truncate ps-1.5 text-[0.9375rem] font-medium">
                {labels.console}
              </span>
            )}
            <Tooltip
              content={collapsed ? labels.expandSidebar : labels.collapseSidebar}
              side="bottom"
            >
              <IconButton
                icon={SidebarSimple}
                label={collapsed ? labels.expandSidebar : labels.collapseSidebar}
                aria-expanded={!collapsed}
                // The sidebar glyph points at the start edge.
                className="rtl:[&_svg]:-scale-x-100"
                onClick={(event) => {
                  setInstant(event.detail === 0);
                  setCollapsed((c) => !c);
                }}
              />
            </Tooltip>
          </div>
          {nav(collapsed)}
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="mx-auto flex h-14 w-full max-w-[75rem] shrink-0 items-center gap-2 px-3 @md:px-5">
            <IconButton
              icon={List}
              iconWeight="bold"
              label={labels.openNavigation}
              onClick={() => {
                const el = root.current;
                setRtl(!!el && getComputedStyle(el).direction === "rtl");
                setDrawer(true);
              }}
              className="@4xl:hidden"
            />
            <h2 className="min-w-0 truncate text-[0.9375rem] font-medium">
              {data.title}
            </h2>
            {data.environment && <Tag className="shrink-0">{data.environment}</Tag>}
            {data.incident && (
              <StatusPill tone="negative" icon={WarningCircle} className="ms-auto">
                {labels.incident}
              </StatusPill>
            )}
          </header>

          {/* One vertical scroll for the whole dashboard. */}
          <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
            <div className="mx-auto flex w-full max-w-[75rem] flex-col gap-3 px-3 pb-6 @md:px-5 @5xl:grid @5xl:grid-cols-[minmax(0,1fr)_21rem] @5xl:items-start">
              <div className="flex min-w-0 flex-col gap-3">
                <AnimatePresence initial={false}>
                  {data.incident && (
                    <motion.section
                      key="incident"
                      role="alert"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.22, ease: EASE_OUT },
                      }}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      className="flex flex-col gap-3 rounded-[1.375rem] bg-negative/10 p-4 @md:flex-row @md:items-center"
                    >
                      <WarningCircle
                        weight="fill"
                        className="size-5 shrink-0 text-negative"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.9375rem] font-medium">
                          {data.incident.title}
                        </p>
                        <p className="text-[0.8125rem] text-muted-foreground">
                          {data.incident.description}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={onAcknowledge}
                        className="self-start @md:self-auto"
                      >
                        {labels.acknowledge}
                      </Button>
                    </motion.section>
                  )}
                </AnimatePresence>
                {data.incident && data.incident.approvals.length > 0 && (
                  <ToolApprovalQueue
                    data={data.incident.approvals}
                    layout="flat"
                    defaultExpanded={data.incident.approvals[0]?.id}
                    onDecide={onDecide}
                    labels={labels.approvals}
                    className="max-w-none"
                  />
                )}
                <StatGrid
                  data={data.stats}
                  sparklines
                  locale={locale}
                  labels={labels.stats}
                  className="max-w-none"
                />
                <BackgroundAgents
                  data={data.agents}
                  layout="grid"
                  onOpen={onSelectAgent}
                  labels={labels.agents}
                  className="max-w-none"
                />
                <section
                  aria-label={labels.trace(data.run.name)}
                  // Flame labels can run past the last block; keep them inside the screen.
                  className="min-w-0 overflow-hidden rounded-[1.375rem]"
                >
                  <RunTrace
                    data={{ spans: data.run.spans, elapsedMs: data.run.elapsedMs }}
                    view="flame"
                    locale={locale}
                    labels={labels.runTrace}
                    className="max-w-none"
                  />
                </section>
                <EvalResults
                  data={data.evals}
                  view="compare"
                  locale={locale}
                  labels={labels.evals}
                  className="max-w-none"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-3">{side}</div>
            </div>
          </main>
        </div>

        <NavDrawer
          open={drawer}
          onClose={() => setDrawer(false)}
          rtl={rtl}
          labels={labels}
        >
          {nav(false)}
        </NavDrawer>

        {/* Toasts stay inside the screen instead of the page corner. */}
        <Toaster position="bottom-end" labels={labels.toasts} className="absolute" />
      </div>
    </MotionConfig>
  );
}

/** The nav as a drawer inside the screen (not a page portal), for narrow widths. */
function NavDrawer({
  open,
  onClose,
  rtl,
  labels,
  children,
}: {
  open: boolean;
  onClose: () => void;
  rtl: boolean;
  labels: AgentConsoleLabels;
  children: React.ReactNode;
}) {
  // Off-screen past the start edge.
  const away = rtl ? "105%" : "-105%";
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) {
      return;
    }
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-20 @4xl:hidden">
          <motion.button
            type="button"
            aria-label={labels.closeNavigation}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="absolute inset-0 bg-black/40"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={labels.navigation}
            tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { x: away }}
            animate={{
              x: 0,
              opacity: 1,
              transition: { duration: 0.4, ease: [0.32, 0.72, 0, 1] },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.15 } }
                : { x: away, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
            }
            className="absolute inset-y-2 start-2 flex w-[min(17rem,calc(100%-3rem))] flex-col gap-2 overflow-y-auto rounded-[1.5rem] bg-surface p-3 outline-none"
          >
            <div className="flex items-center justify-between ps-1.5">
              <span className="text-[0.9375rem] font-medium">{labels.console}</span>
              <IconButton
                icon={X}
                iconWeight="bold"
                label={labels.close}
                onClick={onClose}
              />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ---- loading skeleton ----

const navLineWidths = ["w-16", "w-12", "w-14", "w-[3.25rem]", "w-[4.25rem]"];
const teamLineWidths = ["w-20", "w-16", "w-24", "w-14", "w-20"];
const statLabelWidths = ["w-20", "w-24", "w-16", "w-20", "w-24", "w-16"];
const usageBarHeights = [42, 58, 50, 72, 64, 88, 78];
const flameRows: Array<Array<{ x: number; w: number }>> = [
  [{ x: 0, w: 99 }],
  [
    { x: 2, w: 12 },
    { x: 15, w: 10 },
    { x: 26, w: 36 },
  ],
  [
    { x: 26, w: 17 },
    { x: 45, w: 15 },
  ],
  [{ x: 62, w: 26 }],
];

/** A ShellHeader-shaped block: icon tile, title/subtitle lines, aside slot. */
function ShellHeaderSkeleton({ aside }: { aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 ps-1.5 pe-3.5 pt-1.5 pb-3">
      <Skeleton className="size-9 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-2.5 w-36" />
      </div>
      {aside}
    </div>
  );
}

function StatsRegionSkeleton({ count }: { count: number }) {
  return (
    <Shell className="max-w-2xl">
      <div
        className={cn(
          "grid gap-1.5",
          count > 2 ? "grid-cols-1 @xs:grid-cols-2" : "grid-cols-1 @md:grid-cols-2",
        )}
      >
        {Array.from({ length: count }, (_, i) => (
          <Panel key={i} className="flex flex-col gap-2 p-4">
            <Skeleton
              className={cn("h-3", statLabelWidths[i % statLabelWidths.length])}
            />
            <div className="flex items-end justify-between gap-3">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-7 w-[4.5rem]" />
            </div>
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-14 rounded-full" />
              <Skeleton className="h-2.5 w-16" />
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
            <div className="flex justify-between gap-2">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-2.5 w-10" />
            </div>
          </Panel>
        ))}
      </div>
    </Shell>
  );
}

function AgentsRegionSkeleton({ count }: { count: number }) {
  return (
    <Shell className="max-w-xl">
      <ul className="grid grid-cols-1 gap-1.5 @md:grid-cols-2">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <div className="flex h-full min-h-40 flex-col rounded-2xl bg-surface-inset p-3.5">
              <div className="flex items-start justify-between gap-2">
                <Skeleton className={cn("h-4", i % 2 ? "w-24" : "w-32")} />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="mt-2 flex flex-col gap-1.5">
                <Skeleton className="h-3 w-11/12" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              <div className="mt-auto pt-4">
                <Skeleton className="h-3 w-1/2" />
                <div className="mt-2 flex h-7 items-center justify-between gap-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="size-7 rounded-full" />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function TraceRegionSkeleton() {
  return (
    <Shell className="max-w-2xl">
      <Panel className="p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div dir="ltr" className="flex flex-col gap-2 overflow-hidden rounded-xl">
          {flameRows.map((row, r) => (
            <div key={r} className="relative h-[1.375rem]">
              {row.map((bar, b) => (
                <Skeleton
                  key={b}
                  className="absolute inset-y-0 rounded-md"
                  style={{ left: `${bar.x}%`, width: `${bar.w}%` }}
                />
              ))}
            </div>
          ))}
        </div>
        <Skeleton className="mt-3 h-3 w-48" />
      </Panel>
    </Shell>
  );
}

function EvalsRegionSkeleton() {
  return (
    <Shell className="max-w-lg">
      <ShellHeaderSkeleton aside={<Skeleton className="h-7 w-16" />} />
      <Panel className="p-3">
        {[0, 1, 2].map((m) => (
          <div key={m} className={cn(m > 0 && "mt-3")}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <Skeleton className={cn("h-3", m % 2 ? "w-24" : "w-20")} />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            {[0, 1].map((row) => (
              <div key={row} className="flex items-center gap-2 py-0.5">
                <Skeleton className="h-2.5 w-16 shrink-0" />
                <Skeleton className="h-2 flex-1 rounded-full" />
                <Skeleton className="h-2.5 w-16 shrink-0" />
              </div>
            ))}
          </div>
        ))}
        <Skeleton className="mt-4 mb-1 h-3.5 w-32" />
        {[0, 1].map((r) => (
          <div key={r} className="flex items-center gap-2 px-2 py-2">
            <Skeleton className="size-3.5 shrink-0 rounded-full" />
            <Skeleton className={cn("h-3 flex-1", r % 2 ? "max-w-52" : "max-w-40")} />
            <Skeleton className="h-2.5 w-8" />
          </div>
        ))}
      </Panel>
    </Shell>
  );
}

function UsageRegionSkeleton() {
  return (
    <Shell className="max-w-lg">
      <ShellHeaderSkeleton aside={<Skeleton className="h-7 w-20" />} />
      <Panel>
        <div dir="ltr" className="flex h-44 items-end gap-2 px-4 pt-14 pb-2">
          {usageBarHeights.map((h, i) => (
            <Skeleton key={i} className="flex-1 rounded-md" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div dir="ltr" className="flex gap-2 px-4 pb-2">
          {usageBarHeights.map((_, i) => (
            <Skeleton key={i} className="h-2 flex-1" />
          ))}
        </div>
        <ul className="px-2 pb-2">
          {[0, 1].map((m) => (
            <li key={m} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <Skeleton className="size-2 shrink-0 rounded-full" />
              <Skeleton className={cn("h-3 flex-1", m % 2 ? "max-w-28" : "max-w-36")} />
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-2.5 w-20" />
            </li>
          ))}
        </ul>
      </Panel>
      <footer className="px-3.5 pt-3 pb-2.5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-10" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
      </footer>
    </Shell>
  );
}

function LimitsRegionSkeleton() {
  return (
    <Shell className="max-w-md">
      <ShellHeaderSkeleton aside={<Skeleton className="h-5 w-20 rounded-full" />} />
      <Panel className="px-4 py-1.5">
        {[0, 1, 2].map((b) => (
          <div
            key={b}
            className={cn("py-2.5", b > 0 && "border-t border-foreground/[0.05]")}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <Skeleton className={cn("h-3", b % 2 ? "w-28" : "w-20")} />
              <Skeleton className="h-2.5 w-24" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="mt-1.5 h-2.5 w-32" />
          </div>
        ))}
      </Panel>
    </Shell>
  );
}

function ContextRegionSkeleton() {
  return (
    <Shell className="max-w-md">
      <Panel className="p-4">
        <div className="mb-1 flex items-center justify-between gap-3">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="mb-4 flex items-baseline gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
        <div className="grid grid-cols-20 gap-1">
          {Array.from({ length: 20 }, (_, i) => (
            <Skeleton key={i} className="aspect-square rounded-[3px]" />
          ))}
        </div>
        <Skeleton className="mt-3 h-3 w-3/4" />
      </Panel>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 px-3 py-3 @sm:grid-cols-2">
        {[0, 1, 2, 3].map((s) => (
          <li key={s} className="flex items-start gap-2.5 py-1">
            <Skeleton className="mt-1 size-2.5 shrink-0 rounded-[3px]" />
            <Skeleton className={cn("h-2.5 flex-1", s % 2 ? "max-w-24" : "max-w-32")} />
          </li>
        ))}
      </ul>
    </Shell>
  );
}

/**
 * Layout-preserving placeholder for the console. Pure and hook-free: the
 * sidebar uses the same container breakpoints as the live screen, regions stay
 * in their grid positions, and nothing flashes an empty state while loading.
 */
function AgentConsoleSkeleton({
  data,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<
  AgentConsoleProps,
  | "loading"
  | "section"
  | "onSectionChange"
  | "onSelectAgent"
  | "onDecide"
  | "onRetryLimits"
  | "onAcknowledge"
>) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const team = skeleton?.team ?? data?.team.length ?? 3;
  const stats = skeleton?.stats ?? data?.stats.length ?? 4;
  const agents = skeleton?.agents ?? data?.agents.length ?? 4;
  return (
    <SkeletonGroup
      label={labels.loading}
      className={cn(
        "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
        className,
      )}
    >
      <aside className="hidden w-58 shrink-0 flex-col gap-4 overflow-x-hidden overflow-y-auto p-3 pe-0 @4xl:flex">
        <div className="flex h-9 items-center justify-between px-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="size-8 rounded-full" />
        </div>
        <ul className="flex flex-col gap-0.5">
          {navLineWidths.map((w, i) => (
            <li
              key={i}
              className={cn(
                "flex h-9 items-center gap-3 rounded-xl px-2.5",
                i === 0 && "bg-surface-raised",
              )}
            >
              <Skeleton className="size-4 shrink-0 rounded" />
              <Skeleton className={cn("h-3", w)} />
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-0.5">
          <div className="flex h-8 items-center justify-between px-2.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="size-5 rounded-full" />
          </div>
          {Array.from({ length: team }, (_, i) => (
            <div key={i} className="flex h-9 items-center gap-2.5 px-2">
              <Skeleton className="size-7 shrink-0 rounded-[30%]" />
              <Skeleton
                className={cn("h-3", teamLineWidths[i % teamLineWidths.length])}
              />
            </div>
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="mx-auto flex h-14 w-full max-w-[75rem] shrink-0 items-center gap-2 px-3 @md:px-5">
          <Skeleton className="size-8 rounded-full @4xl:hidden" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="ms-auto h-5 w-14 rounded-full" />
        </header>
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          <div className="mx-auto flex w-full max-w-[75rem] flex-col gap-3 px-3 pb-6 @md:px-5 @5xl:grid @5xl:grid-cols-[minmax(0,1fr)_21rem] @5xl:items-start">
            <div className="flex min-w-0 flex-col gap-3">
              <StatsRegionSkeleton count={stats} />
              <AgentsRegionSkeleton count={agents} />
              <TraceRegionSkeleton />
              <EvalsRegionSkeleton />
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <UsageRegionSkeleton />
              <LimitsRegionSkeleton />
              <ContextRegionSkeleton />
            </div>
          </div>
        </main>
      </div>
    </SkeletonGroup>
  );
}
