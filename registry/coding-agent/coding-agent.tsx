// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { Code, GitBranch, SidebarSimple } from "@phosphor-icons/react";
import { MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/action-button";
import { Avatar } from "@/components/ui/agent-avatar";
import { AgentComposer } from "@/components/ui/agent-composer";
import type {
  AgentComposerLabels,
  ComposerMessage,
  ComposerMode,
} from "@/components/ui/agent-composer";
import { AgentStatus } from "@/components/ui/agent-status";
import type { AgentStatusData, AgentStatusLabels } from "@/components/ui/agent-status";
import { ChatThread } from "@/components/ui/chat-thread";
import type { ChatThreadLabels, ThreadMessage } from "@/components/ui/chat-thread";
import { CheckpointTimeline } from "@/components/ui/checkpoint-timeline";
import type {
  Checkpoint,
  CheckpointTimelineLabels,
} from "@/components/ui/checkpoint-timeline";
import { FileChanges } from "@/components/ui/file-changes";
import type {
  FileChange,
  FileChangesLabels,
  HunkSelection,
} from "@/components/ui/file-changes";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Segmented } from "@/components/ui/segmented-control";
import { Tag } from "@/components/ui/status-pill";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { TerminalOutput } from "@/components/ui/terminal-output";
import type { TerminalOutputLabels, TerminalRun } from "@/components/ui/terminal-output";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { EASE_IN_OUT, instant as noMotion } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type WorkTab = "changes" | "terminal" | "preview";

/** The tabs below render exactly these values, so membership validates the type. */
const isWorkTab = (value: string): value is WorkTab =>
  value === "changes" || value === "terminal" || value === "preview";

export type CodingAgentData = {
  /** The task, shown in the header. */
  title: string;
  repo: string;
  branch: string;
  model: string;
  user: { name: string; avatar?: string };
  /** Thread turns; `content` can hold plans, tool calls and approval requests. */
  messages: Array<ThreadMessage>;
  /** Live status line at the end of the thread while the agent works. */
  activity?: AgentStatusData;
  files: Array<FileChange>;
  terminal: TerminalRun;
  checkpoints: Array<Checkpoint>;
  /** What the preview tab renders, with the address it shows. */
  preview: { url: string; content: React.ReactNode };
};

export type CodingAgentSkeletonOptions = {
  /** Number of chat turn placeholders before the real cardinality is known. */
  messages?: number;
  /** Number of file tab placeholders in the Changes panel before the real cardinality is known. */
  files?: number;
};

export type CodingAgentProps = {
  /** Pass null while the run is loading. */
  data: CodingAgentData | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: CodingAgentSkeletonOptions;
  status?: "idle" | "streaming";
  /** Controls the work panel tab. */
  tab?: WorkTab;
  onTabChange?: (tab: WorkTab) => void;
  onSend?: (message: ComposerMessage) => void;
  onStop?: () => void;
  onApply?: (selection: HunkSelection) => void;
  onDiscard?: () => void;
  applying?: boolean;
  onRestore?: (checkpoint: Checkpoint) => void;
  /** Formats message times in the thread. */
  locale?: string;
  labels?: Partial<CodingAgentLabels>;
  className?: string;
};

export type CodingAgentLabels = {
  /** Screen-reader announcement while the screen is loading. */
  loading: string;
  showChat: string;
  hideChat: string;
  showWork: string;
  hideWork: string;
  /** Screen-reader name of the pane switch in the narrow layout. */
  show: string;
  panes: Record<"chat" | WorkTab, string>;
  /** Screen-reader names of the two panes. */
  conversation: string;
  work: string;
  /** Composer placeholders, idle and while the agent works. */
  askForChange: string;
  followUp: string;
  noChanges: string;
  /** Strings of the components inside the screen. */
  thread?: Partial<ChatThreadLabels>;
  activity?: Partial<AgentStatusLabels>;
  composer?: Partial<AgentComposerLabels>;
  checkpoints?: Partial<CheckpointTimelineLabels>;
  files?: Partial<FileChangesLabels>;
  terminal?: Partial<TerminalOutputLabels>;
};

const defaultLabels: CodingAgentLabels = {
  loading: "Loading the coding agent",
  showChat: "Show chat",
  hideChat: "Hide chat",
  showWork: "Show work panel",
  hideWork: "Hide work panel",
  show: "Show",
  panes: { chat: "Chat", changes: "Changes", terminal: "Terminal", preview: "Preview" },
  conversation: "Conversation",
  work: "Work",
  askForChange: "Ask for a change…",
  followUp: "Add a follow-up…",
  noChanges: "No changes yet. Files the agent edits show up here.",
};

const LabelsContext = createContext<CodingAgentLabels>(defaultLabels);

type Layout = "split" | "chat" | "work";
type Pane = "chat" | WorkTab;

/** Container width (px) from which chat and the work panel sit side by side. */
const SPLIT_AT = 960;

/**
 * A coding agent at work: the conversation on the start side, what it changed on
 * the end side. Wide, both panes can be collapsed; narrow, a switch shows one at a time.
 * The thread is the only scroll on its side and the composer stays pinned.
 */
export function CodingAgent({
  data,
  loading = false,
  skeleton,
  ...props
}: CodingAgentProps) {
  if (loading || data === null) {
    return <CodingAgentSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <CodingAgentLoaded {...props} data={data} />;
}

function CodingAgentLoaded({
  data,
  status = "idle",
  tab: tabProp,
  onTabChange,
  onSend,
  onStop,
  onApply,
  onDiscard,
  applying,
  onRestore,
  locale,
  labels: labelOverrides,
  className,
}: Omit<CodingAgentProps, "data" | "loading" | "skeleton"> & { data: CodingAgentData }) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const root = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(true);
  const [layout, setLayout] = useState<Layout>("split");
  const [instant, setInstant] = useState(false);
  const [ownTab, setOwnTab] = useState<WorkTab>("changes");
  const tab = tabProp ?? ownTab;
  const setTab = (next: WorkTab) => {
    setOwnTab(next);
    onTabChange?.(next);
  };
  const [pane, setPane] = useState<Pane>("chat");

  // Layout depends on the screen's own width, not the viewport.
  useEffect(() => {
    const el = root.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setWide(el.offsetWidth >= SPLIT_AT));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const toggle = (event: React.MouseEvent, side: "chat" | "work") => {
    // Keyboard toggles snap; pointer toggles animate.
    setInstant(event.detail === 0);
    setLayout((current) =>
      side === "chat"
        ? current === "work"
          ? "split"
          : "work"
        : current === "chat"
          ? "split"
          : "chat",
    );
  };

  const chatShown = layout !== "work";
  const workShown = layout !== "chat";
  const changes = data.files.reduce((n, f) => n + f.hunks.length, 0);

  const chat = (
    <ChatColumn
      data={data}
      status={status}
      onSend={onSend}
      onStop={onStop}
      locale={locale}
    />
  );

  return (
    <LabelsContext.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <div
          ref={root}
          className={cn(
            "@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground",
            className,
          )}
        >
          <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5 @md:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <h2 className="min-w-0 truncate text-[0.9375rem] font-medium">
                {data.title}
              </h2>
              <Tag className="hidden shrink-0 gap-1 @lg:inline-flex">
                <GitBranch weight="bold" className="size-3" aria-hidden="true" />
                <span dir="ltr">{data.branch}</span>
              </Tag>
            </div>
            <div className="flex items-center gap-1">
              {wide && (
                <>
                  <PaneToggle
                    label={chatShown ? labels.hideChat : labels.showChat}
                    pressed={chatShown}
                    onClick={(e) => toggle(e, "chat")}
                  />
                  <PaneToggle
                    label={workShown ? labels.hideWork : labels.showWork}
                    pressed={workShown}
                    mirrored
                    onClick={(e) => toggle(e, "work")}
                  />
                </>
              )}
              <Avatar
                name={data.user.name}
                src={data.user.avatar}
                size="sm"
                className="ms-1"
              />
            </div>
            {!wide && (
              <Segmented<Pane>
                label={labels.show}
                size="sm"
                value={pane}
                onValueChange={setPane}
                className="w-full [&>*]:flex-1"
                options={[
                  { value: "chat", label: labels.panes.chat },
                  {
                    value: "changes",
                    label: `${labels.panes.changes}${changes ? ` ${changes}` : ""}`,
                  },
                  { value: "terminal", label: labels.panes.terminal },
                  { value: "preview", label: labels.panes.preview },
                ]}
              />
            )}
          </header>

          {wide ? (
            <div className="flex min-h-0 flex-1 gap-1.5 px-1.5 pb-1.5">
              <motion.div
                initial={false}
                animate={{
                  width: layout === "split" ? "44%" : layout === "chat" ? "100%" : "0%",
                }}
                transition={instant ? noMotion : { duration: 0.32, ease: EASE_IN_OUT }}
                inert={!chatShown}
                aria-hidden={!chatShown || undefined}
                className="min-w-0 shrink-0 overflow-hidden"
              >
                <div className="h-full min-w-[22rem]">{chat}</div>
              </motion.div>
              <div
                inert={!workShown}
                aria-hidden={!workShown || undefined}
                className="min-w-0 flex-1 overflow-hidden"
              >
                <div className="h-full min-w-[26rem]">
                  <WorkPanel
                    data={data}
                    tab={tab}
                    onTabChange={setTab}
                    changes={changes}
                    onApply={onApply}
                    onDiscard={onDiscard}
                    applying={applying}
                    onRestore={onRestore}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 px-1.5 pb-1.5">
              {pane === "chat" ? (
                chat
              ) : (
                <WorkPanel
                  data={data}
                  tab={pane}
                  changes={changes}
                  onApply={onApply}
                  onDiscard={onDiscard}
                  applying={applying}
                  onRestore={onRestore}
                />
              )}
            </div>
          )}
        </div>
      </MotionConfig>
    </LabelsContext.Provider>
  );
}

function PaneToggle({
  label,
  pressed,
  mirrored,
  onClick,
}: {
  label: string;
  pressed: boolean;
  mirrored?: boolean;
  onClick: (event: React.MouseEvent) => void;
}) {
  return (
    <Tooltip content={label} side="bottom" align="end">
      <IconButton
        icon={SidebarSimple}
        label={label}
        title={undefined}
        aria-pressed={pressed}
        onClick={onClick}
        // The chat pane sits at the start, so its glyph mirrors under dir="rtl".
        className={cn(
          mirrored ? "ltr:[&_svg]:-scale-x-100" : "rtl:[&_svg]:-scale-x-100",
          !pressed && "text-muted-foreground",
        )}
      />
    </Tooltip>
  );
}

function ChatColumn({
  data,
  status,
  onSend,
  onStop,
  locale,
}: Pick<CodingAgentProps, "onSend" | "onStop" | "locale"> & {
  data: CodingAgentData;
  status: "idle" | "streaming";
}) {
  const labels = useContext(LabelsContext);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<ComposerMode>("act");
  const dock = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(150);

  useEffect(() => {
    const el = dock.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setInset(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      aria-label={labels.conversation}
      className="relative h-full overflow-hidden rounded-[1.375rem] bg-surface"
    >
      <ChatThread
        bare
        data={{ messages: data.messages }}
        agentName={data.model}
        userName={data.user.name}
        bottomInset={inset}
        locale={locale}
        labels={labels.thread}
        contentClassName="w-full px-3 @md:px-4"
        footer={
          data.activity && (
            <AgentStatus
              data={data.activity}
              onStop={onStop}
              maxSteps={0}
              labels={labels.activity}
              className="mt-3 max-w-none"
            />
          )
        }
      />
      <div
        ref={dock}
        className="absolute inset-x-0 bottom-0 bg-surface before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-surface before:to-transparent"
      >
        <div className="px-2 pt-1 pb-2">
          <AgentComposer
            value={draft}
            onValueChange={setDraft}
            mode={mode}
            onModeChange={setMode}
            status={status}
            onSubmit={(message) => {
              onSend?.(message);
              setDraft("");
            }}
            onStop={onStop}
            placeholder={status === "streaming" ? labels.followUp : labels.askForChange}
            labels={labels.composer}
            className="max-w-none"
          />
        </div>
      </div>
    </section>
  );
}

function WorkPanel({
  data,
  tab,
  onTabChange,
  changes,
  onApply,
  onDiscard,
  applying,
  onRestore,
}: Pick<CodingAgentProps, "onApply" | "onDiscard" | "applying" | "onRestore"> & {
  data: CodingAgentData;
  tab: WorkTab;
  /** Without it the panel shows `tab` and renders no tab list (narrow layout). */
  onTabChange?: (tab: WorkTab) => void;
  changes: number;
}) {
  const labels = useContext(LabelsContext);
  const body = (current: WorkTab) =>
    current === "changes" ? (
      <ChangesTab
        data={data}
        onApply={onApply}
        onDiscard={onDiscard}
        applying={applying}
      />
    ) : current === "terminal" ? (
      <TerminalTab run={data.terminal} />
    ) : (
      <PreviewTab preview={data.preview} />
    );

  return (
    <section
      aria-label={labels.work}
      className="flex h-full flex-col overflow-hidden rounded-[1.375rem] bg-surface p-1.5"
    >
      {onTabChange ? (
        <Tabs
          value={tab}
          defaultValue="changes"
          onValueChange={(v) => {
            if (isWorkTab(v)) {
              onTabChange(v);
            }
          }}
          variant="pills"
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-wrap items-center gap-2 ps-1.5 pe-1 pt-1 pb-2">
            <TabList label={labels.work} className="min-w-0">
              <Tab value="changes" count={changes || undefined}>
                {labels.panes.changes}
              </Tab>
              <Tab value="terminal">{labels.panes.terminal}</Tab>
              <Tab value="preview">{labels.panes.preview}</Tab>
            </TabList>
            <Checkpoints data={data.checkpoints} onRestore={onRestore} />
          </div>
          {(["changes", "terminal", "preview"] as const).map((value) => (
            <TabPanel key={value} value={value} className="min-h-0 flex-1">
              {body(value)}
            </TabPanel>
          ))}
        </Tabs>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 ps-1.5 pe-1 pt-1 pb-2">
            <Tag className="gap-1">
              <GitBranch weight="bold" className="size-3" aria-hidden="true" />
              <span dir="ltr" className="truncate">
                {data.branch}
              </span>
            </Tag>
            <Checkpoints data={data.checkpoints} onRestore={onRestore} />
          </div>
          <div className="min-h-0 flex-1">{body(tab)}</div>
        </>
      )}
    </section>
  );
}

function Checkpoints({
  data,
  onRestore,
}: {
  data: Array<Checkpoint>;
  onRestore?: (checkpoint: Checkpoint) => void;
}) {
  const labels = useContext(LabelsContext);
  if (data.length === 0) {
    return null;
  }
  return (
    <CheckpointTimeline
      variant="compact"
      data={data}
      onRestore={onRestore}
      labels={labels.checkpoints}
      className="min-w-0 flex-1 basis-64 bg-foreground/[0.04]"
    />
  );
}

function ChangesTab({
  data,
  onApply,
  onDiscard,
  applying,
}: Pick<CodingAgentProps, "onApply" | "onDiscard" | "applying"> & {
  data: CodingAgentData;
}) {
  const labels = useContext(LabelsContext);
  return (
    // The panel's one scroll. Diff rows clip instead of scrolling sideways.
    <div className="h-full overflow-y-auto overscroll-contain rounded-2xl [&_.overflow-x-auto]:flex-wrap [&_.overflow-x-auto]:overflow-x-hidden">
      {data.files.length === 0 ? (
        <p className="grid h-full place-items-center px-6 text-center text-[0.8125rem] text-muted-foreground">
          {labels.noChanges}
        </p>
      ) : (
        <FileChanges
          data={data.files}
          view="stacked"
          onApply={(selection) => onApply?.(selection)}
          onDiscard={onDiscard}
          applying={applying}
          labels={labels.files}
          className="max-w-none"
        />
      )}
    </div>
  );
}

function TerminalTab({ run }: { run: TerminalRun }) {
  const labels = useContext(LabelsContext);
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(320);

  // The terminal's own log is this tab's single scroll, sized to fill the panel.
  useEffect(() => {
    const el = box.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setHeight(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="h-full overflow-hidden">
      <TerminalOutput
        data={run}
        maxHeight={Math.max(height - 108, 120)}
        labels={labels.terminal}
        className="max-w-none bg-transparent p-0"
      />
    </div>
  );
}

function PreviewTab({ preview }: { preview: CodingAgentData["preview"] }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-surface-inset">
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <Code
          weight="bold"
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <span
          dir="ltr"
          className="min-w-0 truncate rounded-full bg-foreground/[0.05] px-2.5 py-0.5 font-mono text-[0.6875rem] text-muted-foreground"
        >
          {preview.url}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {preview.content}
      </div>
    </div>
  );
}

/* Deterministic widths, so the skeleton is stable across renders and locales. */
const fileTabWidths = ["w-28", "w-36", "w-24", "w-32", "w-28", "w-24"];
const diffLineWidths = ["w-11/12", "w-3/5", "w-4/5", "w-2/3", "w-1/2", "w-3/4"];

/**
 * The loading screen: same viewport shell, header, two panes and docks, with
 * inert placeholders. The wide/narrow split uses the same 60rem the live screen
 * measures, as a container query — no measuring, no hooks.
 */
function CodingAgentSkeleton({
  data,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<CodingAgentProps, "loading">) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const messages = skeleton?.messages ?? data?.messages.length ?? 3;
  const files = skeleton?.files ?? data?.files.length ?? 3;

  return (
    <SkeletonGroup
      label={labels.loading}
      className={cn(
        "@container relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground",
        className,
      )}
    >
      <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5 @md:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Skeleton className="h-4 w-44 max-w-full" />
          <Skeleton className="hidden h-5 w-32 rounded-full @lg:block" />
        </div>
        <div className="flex items-center gap-1">
          <Skeleton className="hidden size-8 rounded-full @min-[60rem]:block" />
          <Skeleton className="hidden size-8 rounded-full @min-[60rem]:block" />
          <Skeleton className="ms-1 size-7 rounded-full" />
        </div>
        {/* The narrow layout's pane switch. */}
        <Skeleton className="h-8 w-full rounded-full @min-[60rem]:hidden" />
      </header>

      {/* Wide: chat and work side by side, like the unmeasured first frame. */}
      <div className="hidden min-h-0 flex-1 gap-1.5 px-1.5 pb-1.5 @min-[60rem]:flex">
        <div className="w-[44%] shrink-0">
          <ChatColumnSkeleton messages={messages} />
        </div>
        <div className="min-w-0 flex-1">
          <WorkPanelSkeleton files={files} />
        </div>
      </div>

      {/* Narrow: one pane at a time; the chat is the default. */}
      <div className="min-h-0 flex-1 px-1.5 pb-1.5 @min-[60rem]:hidden">
        <ChatColumnSkeleton messages={messages} />
      </div>
    </SkeletonGroup>
  );
}

/** The chat pane: turn shapes in the thread area, composer dock pinned at the bottom. */
function ChatColumnSkeleton({ messages }: { messages: number }) {
  return (
    <section className="relative h-full overflow-hidden rounded-[1.375rem] bg-surface">
      <div className="flex flex-col gap-4 px-3 py-5 @md:px-4">
        {Array.from({ length: messages }, (_, i) =>
          i === 0 ? (
            // The task: a user bubble at the end side.
            <div key={i} className="flex justify-end">
              <Skeleton className="h-9 w-3/5 rounded-2xl" />
            </div>
          ) : (
            // Agent turns: avatar, a couple of text lines and a rich block.
            <div key={i} className="flex gap-2.5">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton
                  className={cn("h-3", i % 2 === 0 ? "w-4/5" : "w-11/12")}
                  style={{ animationDelay: "120ms" }}
                />
                <Skeleton className="h-3 w-3/5" style={{ animationDelay: "240ms" }} />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            </div>
          ),
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-surface before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-surface before:to-transparent">
        <div className="px-2 pt-1 pb-2">
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    </section>
  );
}

/** The work pane: tab pills and checkpoints row over the Changes tab shape. */
function WorkPanelSkeleton({ files }: { files: number }) {
  return (
    <section className="flex h-full flex-col overflow-hidden rounded-[1.375rem] bg-surface p-1.5">
      <div className="flex flex-wrap items-center gap-2 ps-1.5 pe-1 pt-1 pb-2">
        <div className="flex gap-0.5 rounded-[1.125rem] bg-foreground/[0.05] p-0.5">
          <Skeleton className="h-8 w-24 rounded-full bg-surface-inset" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <Skeleton className="h-8 min-w-0 flex-1 basis-64 rounded-full" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* File tabs, then the open file — never the empty "no changes" state. */}
        <div className="flex gap-1 overflow-hidden px-1 pb-1.5">
          {Array.from({ length: files }, (_, i) => (
            <Skeleton
              key={i}
              className={cn(
                "h-8 shrink-0 rounded-full",
                fileTabWidths[i % fileTabWidths.length],
              )}
            />
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-surface-inset p-2">
          <p className="flex items-center gap-2 px-2 pt-1 pb-2.5">
            <Skeleton className="h-3.5 w-52" />
          </p>
          <div className="flex flex-col gap-2">
            <HunkSkeleton lines={4} seed={0} />
            <HunkSkeleton lines={3} seed={3} />
          </div>
        </div>
        <div className="flex items-center gap-3 py-1.5 ps-3 pe-0.5">
          <Skeleton className="me-auto h-3.5 w-40" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      </div>
    </section>
  );
}

/** One hunk of the changes shape: header row and diff lines on the real grid. */
function HunkSkeleton({ lines, seed }: { lines: number; seed: number }) {
  return (
    <div className="overflow-hidden rounded-xl bg-foreground/[0.04]">
      <div className="flex items-center justify-between gap-3 py-1.5 ps-3 pe-1.5">
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-7 w-32 rounded-full" />
      </div>
      {/* Code reads left to right in any language, like the real diff. */}
      <div dir="ltr" className="pb-1.5">
        {Array.from({ length: lines }, (_, i) => (
          <div
            key={i}
            className="grid h-5 grid-cols-[2.25rem_2.25rem_1rem_minmax(0,1fr)] items-center pr-4"
          >
            <Skeleton
              className={cn(
                "col-start-4 h-2.5",
                diffLineWidths[(seed + i) % diffLineWidths.length],
              )}
              style={{ animationDelay: `${((seed + i) % 4) * 120}ms` }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
