// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { CheckCircle, Circle, ListChecks, SidebarSimple, X } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/action-button";
import { AgentComposer } from "@/components/ui/agent-composer";
import type { AgentComposerLabels } from "@/components/ui/agent-composer";
import { Avatar } from "@/components/ui/agent-avatar";
import { ChatThread } from "@/components/ui/chat-thread";
import type { ChatThreadLabels, ThreadMessage } from "@/components/ui/chat-thread";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { ProgressBar } from "@/components/ui/progress-bar";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Tag } from "@/components/ui/status-pill";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { EASE_OUT, spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type SummaryItem = {
  id: string;
  label: string;
  /** What's been decided; empty while it's still open. */
  value?: string;
  icon?: Icon;
};

export type BookingAssistantData = {
  title: string;
  model: string;
  /** Thread turns; `content` holds the interactive answers (questions, pickers, forms). */
  messages: Array<ThreadMessage>;
  /** The side panel: one row per decision, filled in as the chat goes. */
  summary: { title: string; items: Array<SummaryItem>; estimate?: string };
  user: { name: string; avatar?: string };
};

export type BookingAssistantLabels = {
  /** Screen-reader announcement while the planning screen is loading. */
  loading: string;
  /** Tooltip on the summary toggle. */
  hideSummary: string;
  showSummary: string;
  /** Screen-reader names built from the summary title. */
  hide: (title: string) => string;
  show: (title: string) => string;
  close: (title: string) => string;
  /** The drawer's close button. */
  closeButton: string;
  placeholder: string;
  /** Rolling count in the panel, e.g. "2 of 5". */
  decidedOf: (decided: number, total: number) => string;
  /** Rolling count in the header, e.g. "2/5". */
  decidedShort: (decided: number, total: number) => string;
  /** Word after either count. */
  decided: string;
  /** Screen-reader name of the progress bar. */
  decisionsMade: string;
  notDecided: string;
  /** Read after a decided value. */
  decidedStatus: string;
  estimate: string;
  /** Passed through to the components the screen is built from. */
  chatThread?: Partial<ChatThreadLabels>;
  composer?: Partial<AgentComposerLabels>;
};

const defaultLabels: BookingAssistantLabels = {
  loading: "Loading booking assistant",
  hideSummary: "Hide summary",
  showSummary: "Show summary",
  hide: (title) => `Hide ${title.toLowerCase()}`,
  show: (title) => `Show ${title.toLowerCase()}`,
  close: (title) => `Close ${title.toLowerCase()}`,
  closeButton: "Close",
  placeholder: "Ask for changes…",
  decidedOf: (decided, total) => `${decided} of ${total}`,
  decidedShort: (decided, total) => `${decided}/${total}`,
  decided: "decided",
  decisionsMade: "Decisions made",
  notDecided: "Not decided yet",
  decidedStatus: ", decided",
  estimate: "Estimate",
};

export type BookingAssistantSkeletonOptions = {
  /** Number of message placeholders before the thread cardinality is known. */
  count?: number;
  /** Number of decision rows in the summary panel. */
  items?: number;
};

export type BookingAssistantProps = {
  /** Pass null while the initial screen data is loading. */
  data: BookingAssistantData | null;
  /** Force the skeleton while loading, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: BookingAssistantSkeletonOptions;
  status?: "idle" | "streaming";
  onSend?: (text: string) => void;
  onStop?: () => void;
  /** Controls the summary panel; uncontrolled by default (open). */
  summaryOpen?: boolean;
  onSummaryOpenChange?: (open: boolean) => void;
  /** Your own UI strings, plus labels for the inner components, for translating. */
  labels?: Partial<BookingAssistantLabels>;
  /** Intl locale for message times and the progress bar. */
  locale?: string;
  className?: string;
};

const PANEL = 288;

/**
 * An assistant that acts: the thread carries interactive answers and a summary
 * panel tracks what's decided. From 64rem the summary is a collapsible side panel;
 * below it opens as an in-place drawer. One vertical scroll, composer pinned.
 */
export function BookingAssistant({
  data,
  loading = false,
  skeleton,
  ...props
}: BookingAssistantProps) {
  if (loading || data === null) {
    return <BookingAssistantSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <BookingAssistantLoaded {...props} data={data} />;
}

function BookingAssistantLoaded({
  data,
  status = "idle",
  onSend,
  onStop,
  summaryOpen: openProp,
  onSummaryOpenChange,
  labels: labelOverrides,
  locale,
  className,
}: Omit<BookingAssistantProps, "data" | "loading" | "skeleton"> & {
  data: BookingAssistantData;
}) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState("");
  const [openState, setOpenState] = useState(true);
  const open = openProp ?? openState;
  const [drawer, setDrawer] = useState(false);
  // Toggling from the keyboard is instant; a click animates the width.
  const [instant, setInstant] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(140);
  const root = useRef<HTMLDivElement>(null);
  // The drawer comes in from the end edge, which is the left in RTL.
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    if (root.current) {
      setRtl(getComputedStyle(root.current).direction === "rtl");
    }
  }, []);

  useEffect(() => {
    const el = dock.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setInset(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    onSummaryOpenChange?.(next);
  };

  const toggle = (event: React.MouseEvent) => {
    setInstant(event.detail === 0 || !!reduce);
    // The same button opens the side panel when there's room, the drawer otherwise.
    const wide = event.currentTarget.closest<HTMLElement>("[data-screen]")?.offsetWidth;
    if (wide && wide >= 1024) {
      setOpen(!open);
    } else {
      setDrawer(true);
    }
  };

  const { items } = data.summary;
  const decided = items.filter((item) => item.value).length;
  const summary = (
    <Summary data={data.summary} decided={decided} labels={labels} locale={locale} />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        data-screen
        className={cn(
          "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
          className,
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 px-3 @md:px-5">
            <h2 className="min-w-0 truncate text-[0.9375rem] font-medium">
              {data.title}
            </h2>
            <Tag className="hidden shrink-0 @md:inline-flex">{data.model}</Tag>
            <div className="ms-auto flex items-center gap-1.5">
              <span className="hidden text-[0.8125rem] text-muted-foreground tabular-nums @md:inline @5xl:hidden">
                <RollingNumber value={labels.decidedShort(decided, items.length)} />
                {` ${labels.decided}`}
              </span>
              <Tooltip
                content={open ? labels.hideSummary : labels.showSummary}
                align="end"
                side="bottom"
              >
                <IconButton
                  icon={SidebarSimple}
                  label={
                    open
                      ? labels.hide(data.summary.title)
                      : labels.show(data.summary.title)
                  }
                  aria-expanded={open}
                  onClick={toggle}
                  // The panel sits at the end edge: the icon's bar faces it in either direction.
                  className="-scale-x-100 rtl:scale-x-100"
                />
              </Tooltip>
              <Avatar name={data.user.name} src={data.user.avatar} size="sm" />
            </div>
          </header>

          {/* One scroll for the conversation; the composer is pinned over its bottom. */}
          <div className="relative min-h-0 flex-1">
            <ChatThread
              bare
              data={{ messages: data.messages }}
              agentName={data.model}
              userName={data.user.name}
              locale={locale}
              labels={labels.chatThread}
              bottomInset={inset}
              contentClassName="mx-auto w-full max-w-3xl @md:px-5"
            />
            <div
              ref={dock}
              className="absolute inset-x-0 bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent"
            >
              <div className="mx-auto w-full max-w-3xl px-3 pt-1 pb-3 @md:px-5 @md:pb-5">
                <AgentComposer
                  value={draft}
                  onValueChange={setDraft}
                  showModes={false}
                  status={status}
                  onSubmit={(message) => {
                    if (!message.text.trim()) {
                      return;
                    }
                    onSend?.(message.text.trim());
                    setDraft("");
                  }}
                  onStop={onStop}
                  placeholder={labels.placeholder}
                  labels={labels.composer}
                  className="max-w-none"
                />
              </div>
            </div>
          </div>
        </div>

        <motion.aside
          aria-label={data.summary.title}
          initial={false}
          animate={{ width: open ? PANEL : 0 }}
          transition={instant ? { duration: 0 } : spring}
          className="hidden shrink-0 overflow-hidden @5xl:block"
        >
          <div
            className="h-full overflow-y-auto py-3 pe-3"
            style={{ width: PANEL }}
            inert={!open}
          >
            {summary}
          </div>
        </motion.aside>

        <SummaryDrawer
          open={drawer}
          onClose={() => setDrawer(false)}
          label={data.summary.title}
          rtl={rtl}
          labels={labels}
        >
          {summary}
        </SummaryDrawer>
      </div>
    </MotionConfig>
  );
}

function BookingAssistantSkeleton({
  data,
  summaryOpen,
  labels: labelOverrides,
  className,
  skeleton,
}: Omit<BookingAssistantProps, "loading">) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const open = summaryOpen ?? true;
  const messageCount = skeleton?.count ?? data?.messages.length ?? 4;
  const itemCount = skeleton?.items ?? data?.summary.items.length ?? 5;

  return (
    <SkeletonGroup
      label={labels.loading}
      className={cn(
        "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3 @md:px-5">
          <Skeleton className="h-4 w-44 max-w-[45%]" />
          <Skeleton className="hidden h-5 w-20 shrink-0 rounded-full @md:block" />
          <div className="ms-auto flex items-center gap-1.5">
            <Skeleton className="hidden h-4 w-16 @md:block @5xl:hidden" />
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="size-7 rounded-full" />
          </div>
        </header>

        <div className="relative min-h-0 flex-1">
          <div className="h-full overflow-x-hidden overflow-y-auto overscroll-contain">
            <div
              className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 px-4 py-5 @md:px-5"
              style={{ paddingBottom: 164 }}
            >
              {Array.from({ length: messageCount }, (_, i) => (
                <BookingMessageSkeleton key={i} index={i} />
              ))}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent">
            <div className="mx-auto w-full max-w-3xl px-3 pt-1 pb-3 @md:px-5 @md:pb-5">
              <BookingComposerSkeleton />
            </div>
          </div>
        </div>
      </div>

      <aside
        aria-hidden="true"
        className="hidden shrink-0 overflow-hidden @5xl:block"
        style={{ width: open ? PANEL : 0 }}
      >
        <div className="h-full overflow-hidden py-3 pe-3" style={{ width: PANEL }}>
          <SummarySkeleton
            items={itemCount}
            estimate={data ? data.summary.estimate !== undefined : true}
          />
        </div>
      </aside>
    </SkeletonGroup>
  );
}

const bookingRoles = ["user", "assistant", "assistant", "assistant", "user"] as const;
const bookingUserWidths = ["w-64", "w-48", "w-56"] as const;
const bookingLineSets = [
  ["w-4/5", "w-11/12"],
  ["w-11/12", "w-3/5", "w-2/5"],
  ["w-4/5", "w-2/3"],
] as const;

function BookingMessageSkeleton({ index }: { index: number }) {
  const user = bookingRoles[index % bookingRoles.length] === "user";
  if (user) {
    return (
      <div aria-hidden="true" className={cn("flex gap-2.5", index > 0 && "mt-4")}>
        <div className="flex-1" />
        <div className="flex max-w-[80%] flex-col items-end gap-1">
          <Skeleton className="h-3 w-20" />
          <div className="rounded-2xl rounded-se-md bg-surface-raised px-3.5 py-2">
            <Skeleton
              className={cn("h-3.5", bookingUserWidths[index % bookingUserWidths.length])}
            />
          </div>
        </div>
        <Skeleton className="size-7 shrink-0 rounded-full" />
      </div>
    );
  }

  const lines = bookingLineSets[index % bookingLineSets.length];
  return (
    <div aria-hidden="true" className={cn("flex gap-2.5", index > 0 && "mt-4")}>
      <Skeleton className="size-7 shrink-0 rounded-full" />
      <div className="flex max-w-[92%] flex-1 flex-col items-stretch gap-1">
        <Skeleton className="h-3 w-24" />
        <div className="flex flex-col gap-2 pt-1">
          {lines.map((width, line) => (
            <Skeleton
              key={line}
              className={cn("h-3.5", width)}
              style={{ animationDelay: `${(line + 1) * 120}ms` }}
            />
          ))}
        </div>
        {index % 5 === 1 && <Skeleton className="mt-3 h-32 w-full rounded-2xl" />}
        {index % 5 === 2 && (
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        )}
        {index % 5 === 3 && <Skeleton className="mt-3 h-44 w-full rounded-2xl" />}
      </div>
    </div>
  );
}

/** Inert composer geometry matching the pinned AgentComposer dock. */
function BookingComposerSkeleton() {
  return (
    <div aria-hidden="true" className="rounded-[1.375rem] bg-surface p-1.5">
      <div className="rounded-2xl bg-surface-inset">
        <div className="min-h-16 px-4 pt-3 pb-1">
          <Skeleton className="h-4 w-44" />
        </div>
        <div className="flex items-center gap-2 ps-4 pe-2 pb-2">
          <Skeleton className="h-3 w-28 flex-1" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

const summaryLabelWidths = ["w-16", "w-20", "w-24", "w-20", "w-16"] as const;
const summaryValueWidths = ["w-32", "w-40", "w-28", "w-36", "w-24"] as const;

/** Decision rows are placeholders here; loaded empty values still mean undecided. */
function SummarySkeleton({ items, estimate }: { items: number; estimate: boolean }) {
  return (
    <section
      aria-hidden="true"
      className="flex flex-col gap-1.5 rounded-[1.375rem] bg-surface p-1.5"
    >
      <div className="flex items-center gap-3 ps-1.5 pe-3.5 pt-1.5 pb-2">
        <Skeleton className="size-9 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-1.5 h-3 w-20" />
        </div>
      </div>
      <Skeleton className="mx-1.5 mb-1.5 h-2 rounded-full" />
      <ul className="flex flex-col gap-1 rounded-2xl bg-surface-inset p-1.5">
        {Array.from({ length: items }, (_, i) => (
          <li key={i} className="flex items-start gap-3 rounded-xl px-2.5 py-2">
            <Skeleton className="mt-0.5 size-4 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <Skeleton
                className={cn("h-3", summaryLabelWidths[i % summaryLabelWidths.length])}
              />
              <Skeleton
                className={cn(
                  "mt-1.5 h-4",
                  summaryValueWidths[i % summaryValueWidths.length],
                )}
                style={{ animationDelay: `${(i + 1) * 90}ms` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {estimate && (
        <div className="flex items-baseline justify-between px-3.5 py-2.5">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-5 w-20" />
        </div>
      )}
    </section>
  );
}

function Summary({
  data,
  decided,
  labels,
  locale,
}: {
  data: BookingAssistantData["summary"];
  decided: number;
  labels: BookingAssistantLabels;
  locale?: string;
}) {
  return (
    <section className="flex flex-col gap-1.5 rounded-[1.375rem] bg-surface p-1.5">
      <div className="flex items-center gap-3 ps-1.5 pe-3.5 pt-1.5 pb-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-foreground/[0.06] text-muted-foreground">
          <ListChecks weight="fill" className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] font-medium">{data.title}</h3>
          <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
            <RollingNumber value={labels.decidedOf(decided, data.items.length)} />
            {` ${labels.decided}`}
          </p>
        </div>
      </div>
      <ProgressBar
        value={decided}
        max={data.items.length}
        tone="positive"
        striped
        size="sm"
        label={labels.decisionsMade}
        locale={locale}
        className="mx-1.5 mb-1.5"
      />
      <ul className="flex flex-col gap-1 rounded-2xl bg-surface-inset p-1.5">
        {data.items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 rounded-xl px-2.5 py-2">
            {item.value ? (
              <CheckCircle
                weight="fill"
                className="mt-0.5 size-4 shrink-0 text-positive"
                aria-hidden="true"
              />
            ) : (
              <Circle
                weight="bold"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground/50"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[0.8125rem] text-muted-foreground">{item.label}</p>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={item.value ?? "open"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.22, ease: EASE_OUT },
                  }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  className={cn(
                    "text-sm break-words",
                    !item.value && "text-muted-foreground/70",
                  )}
                >
                  {item.value ?? labels.notDecided}
                  <span className="sr-only">
                    {item.value ? labels.decidedStatus : ""}
                  </span>
                </motion.p>
              </AnimatePresence>
            </div>
          </li>
        ))}
      </ul>
      {data.estimate && (
        <div className="flex items-baseline justify-between px-3.5 py-2.5 text-[0.8125rem]">
          <span className="text-muted-foreground">{labels.estimate}</span>
          <RollingNumber value={data.estimate} className="text-base font-medium" />
        </div>
      )}
    </section>
  );
}

/** The summary as a drawer from the end edge that stays inside the screen. */
function SummaryDrawer({
  open,
  onClose,
  label,
  rtl,
  labels,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  rtl: boolean;
  labels: BookingAssistantLabels;
  children: React.ReactNode;
}) {
  const offscreen = rtl ? "-105%" : "105%";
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
        <div className="absolute inset-0 z-20 @5xl:hidden">
          <motion.button
            type="button"
            aria-label={labels.close(label)}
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
            aria-label={label}
            tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { x: offscreen }}
            animate={{
              x: 0,
              opacity: 1,
              transition: { duration: 0.4, ease: [0.32, 0.72, 0, 1] },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.15 } }
                : {
                    x: offscreen,
                    transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] },
                  }
            }
            className="absolute inset-y-2 end-2 flex w-[min(20rem,calc(100%-3rem))] flex-col overflow-y-auto rounded-[1.5rem] bg-background outline-none"
          >
            <div className="flex justify-end px-1.5 pt-1.5">
              <IconButton
                icon={X}
                iconWeight="bold"
                label={labels.closeButton}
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
