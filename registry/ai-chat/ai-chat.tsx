// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { Export, List, SidebarSimple, X } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { IconButton } from "@/components/ui/action-button";
import { AgentComposer } from "@/components/ui/agent-composer";
import { Avatar } from "@/components/ui/agent-avatar";
import { KeyCombo } from "@/components/ui/key-hint";
import type { KeyHintLabels } from "@/components/ui/key-hint";
import type { AgentComposerLabels } from "@/components/ui/agent-composer";
import { ChatThread } from "@/components/ui/chat-thread";
import type { ChatThreadLabels, ThreadMessage } from "@/components/ui/chat-thread";
import { ContextWindowMeter } from "@/components/ui/context-window-meter";
import type {
  ContextSegment,
  ContextWindowMeterLabels,
} from "@/components/ui/context-window-meter";
import { ConversationList } from "@/components/ui/conversation-list";
import type {
  Conversation,
  ConversationListLabels,
} from "@/components/ui/conversation-list";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { PromptSuggestions } from "@/components/ui/prompt-suggestions";
import type {
  PromptSuggestion,
  PromptSuggestionsLabels,
} from "@/components/ui/prompt-suggestions";
import { Tag } from "@/components/ui/status-pill";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { EASE_OUT, instant as instantTransition, spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type AIChatData = {
  conversations: Array<Conversation>;
  activeId?: string;
  /** Title of the open chat, shown in the header. */
  title: string;
  model: string;
  /** Thread turns; `content` can hold any component (tool calls, sources, feedback). */
  messages: Array<ThreadMessage>;
  /** Follow-up chips under the last answer. */
  followUps?: Array<PromptSuggestion>;
  /** Starter cards for an empty chat. */
  starters: Array<PromptSuggestion>;
  context: { limit: number; segments: Array<ContextSegment> };
  user: { name: string; avatar?: string };
};

export type AIChatLabels = {
  /** Screen-reader announcement while the chat screen is loading. */
  loading: string;
  chatHistory: string;
  openHistory: string;
  closeHistory: string;
  close: string;
  showSidebar: string;
  hideSidebar: string;
  /** Header title of an empty chat. */
  newChat: string;
  share: string;
  /** Heading over the starter cards. */
  startersHeading: string;
  /** Composer placeholder in an empty chat. */
  placeholder: string;
  /** Composer placeholder once the chat has messages. */
  replyPlaceholder: string;
  /** Passed through to the components the screen is built from. */
  conversationList?: Partial<ConversationListLabels>;
  chatThread?: Partial<ChatThreadLabels>;
  composer?: Partial<AgentComposerLabels>;
  contextMeter?: Partial<ContextWindowMeterLabels>;
  suggestions?: Partial<PromptSuggestionsLabels>;
  keyHint?: Partial<KeyHintLabels>;
};

const defaultLabels: AIChatLabels = {
  loading: "Loading chat",
  chatHistory: "Chat history",
  openHistory: "Open chat history",
  closeHistory: "Close chat history",
  close: "Close",
  showSidebar: "Show sidebar",
  hideSidebar: "Hide sidebar",
  newChat: "New chat",
  share: "Share chat",
  startersHeading: "What should we work on?",
  placeholder: "Ask anything",
  replyPlaceholder: "Reply…",
};

export type AIChatSkeletonOptions = {
  /** Number of message placeholders before the thread cardinality is known. */
  count?: number;
};

export type AIChatProps = {
  /** Pass null while the screen data is loading. */
  data: AIChatData | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: AIChatSkeletonOptions;
  status?: "idle" | "streaming";
  onSend?: (text: string) => void;
  onStop?: () => void;
  onNewChat?: () => void;
  onSelectConversation?: (conversation: Conversation) => void;
  onShare?: () => void;
  /** Whether the history sidebar is shown at wide widths. Toggle with the button or Cmd/Ctrl + backslash. */
  sidebarOpen?: boolean;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  /** Your own UI strings, plus labels for the inner components, for translating. */
  labels?: Partial<AIChatLabels>;
  /** Intl locale for times and token counts. */
  locale?: string;
  className?: string;
};

/**
 * A full chat screen. Lays out against its own width (container queries), so it
 * works full screen, in a split view or inside a preview frame: from 56rem the
 * history is a sidebar, below it opens as an in-place drawer. The conversation is
 * one vertical scroll and the composer stays pinned over its bottom edge.
 */
export function AIChat({ data, loading = false, skeleton, ...props }: AIChatProps) {
  if (loading || data === null) {
    return <AIChatSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <AIChatLoaded {...props} data={data} />;
}

function AIChatLoaded({
  data,
  status = "idle",
  onSend,
  onStop,
  onNewChat,
  onSelectConversation,
  onShare,
  sidebarOpen: sidebarOpenProp,
  defaultSidebarOpen = true,
  onSidebarOpenChange,
  labels: labelOverrides,
  locale,
  className,
}: Omit<AIChatProps, "data" | "loading" | "skeleton"> & { data: AIChatData }) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const { conversations, activeId, title, model, messages, followUps, starters } = data;
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sidebarOwn, setSidebarOwn] = useState(defaultSidebarOpen);
  const sidebarOpen = sidebarOpenProp ?? sidebarOwn;
  // Keyboard toggles (shortcut or Enter/Space) and reduced motion skip the animation.
  const [sidebarInstant, setSidebarInstant] = useState(false);
  const reduce = useReducedMotion();
  const historyId = useId();
  const toggleSidebar = (fromKeyboard: boolean) => {
    setSidebarInstant(fromKeyboard || !!reduce);
    const next = !sidebarOpen;
    setSidebarOwn(next);
    onSidebarOpenChange?.(next);
  };
  const empty = messages.length === 0;
  const root = useRef<HTMLDivElement>(null);
  // The closed sidebar slides toward the start edge, which is the right in RTL.
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    if (root.current) {
      setRtl(getComputedStyle(root.current).direction === "rtl");
    }
  }, []);
  const dock = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(140);

  // The thread keeps this much room free under its last message for the composer.
  useEffect(() => {
    const el = dock.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(() => setInset(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const send = (text: string) => {
    if (!text.trim()) {
      return;
    }
    onSend?.(text.trim());
    setDraft("");
  };

  const sidebarToggle = (align: "start" | "end") => (
    <Tooltip
      side="bottom"
      align={align}
      content={
        <span className="flex items-center gap-2">
          {sidebarOpen ? labels.hideSidebar : labels.showSidebar}
          <KeyCombo keys={"mod+\\"} labels={labels.keyHint} />
        </span>
      }
    >
      <IconButton
        icon={SidebarSimple}
        label={sidebarOpen ? labels.hideSidebar : labels.showSidebar}
        aria-expanded={sidebarOpen}
        aria-controls={historyId}
        aria-keyshortcuts={"Meta+\\ Control+\\"}
        onClick={(event) => toggleSidebar(event.detail === 0)}
        className="hidden @4xl:inline-flex rtl:[&_svg]:-scale-x-100"
      />
    </Tooltip>
  );

  // In the open sidebar the hide toggle sits in its own header; the drawer copy has none.
  const history = (withToggle: boolean) => (
    <ConversationList
      headerAction={withToggle ? sidebarToggle("end") : undefined}
      data={conversations}
      labels={labels.conversationList}
      activeId={activeId}
      onNew={() => {
        setHistoryOpen(false);
        onNewChat?.();
      }}
      onSelect={(conversation) => {
        setHistoryOpen(false);
        onSelectConversation?.(conversation);
      }}
      className="max-w-none"
    />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "\\") {
            event.preventDefault();
            toggleSidebar(true);
          }
        }}
        className={cn(
          "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
          className,
        )}
      >
        <motion.aside
          id={historyId}
          aria-label={labels.chatHistory}
          aria-hidden={!sidebarOpen || undefined}
          inert={!sidebarOpen}
          initial={false}
          animate={{ width: sidebarOpen ? 288 : 0 }}
          transition={sidebarInstant ? instantTransition : spring}
          className="hidden shrink-0 overflow-hidden @4xl:block"
        >
          <motion.div
            initial={false}
            animate={{
              x: sidebarOpen ? 0 : rtl ? 24 : -24,
              opacity: sidebarOpen ? 1 : 0,
            }}
            transition={sidebarInstant ? instantTransition : spring}
            className="h-full w-72 overflow-y-auto p-3 pe-0"
          >
            {history(true)}
          </motion.div>
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 px-3 @md:px-5">
            <IconButton
              icon={List}
              iconWeight="bold"
              label={labels.openHistory}
              onClick={() => setHistoryOpen(true)}
              className="@4xl:hidden"
            />
            {!sidebarOpen && sidebarToggle("start")}
            <h2 className="min-w-0 truncate text-[0.9375rem] font-medium">
              {empty ? labels.newChat : title}
            </h2>
            <Tag className="hidden shrink-0 @md:inline-flex">{model}</Tag>
            <div className="ms-auto flex items-center gap-1.5">
              {!empty && (
                <IconButton icon={Export} label={labels.share} onClick={onShare} />
              )}
              <Avatar name={data.user.name} src={data.user.avatar} size="sm" />
            </div>
          </header>

          {/* One scroll for the conversation; the composer is pinned over its bottom. */}
          <div className="relative min-h-0 flex-1">
            {empty ? (
              <div className="h-full overflow-y-auto overscroll-contain">
                <div
                  className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-3 pt-6 @md:px-5"
                  style={{ paddingBottom: inset + 24 }}
                >
                  <PromptSuggestions
                    data={starters}
                    variant="cards"
                    heading={labels.startersHeading}
                    labels={labels.suggestions}
                    onSelect={(_, prompt) => send(prompt)}
                    className="mx-auto max-w-2xl"
                  />
                </div>
              </div>
            ) : (
              <ChatThread
                bare
                data={{ messages }}
                agentName={model}
                userName={data.user.name}
                locale={locale}
                labels={labels.chatThread}
                bottomInset={inset}
                contentClassName="mx-auto w-full max-w-3xl @md:px-5"
                footer={
                  followUps &&
                  followUps.length > 0 &&
                  status === "idle" && (
                    <PromptSuggestions
                      data={followUps}
                      variant="chips"
                      labels={labels.suggestions}
                      onSelect={(_, prompt) => send(prompt)}
                      className="mt-3 max-w-none ps-9"
                    />
                  )
                }
              />
            )}

            <div
              ref={dock}
              className="absolute inset-x-0 bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent"
            >
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 pt-1 pb-3 @md:px-5 @md:pb-5">
                <AgentComposer
                  value={draft}
                  onValueChange={setDraft}
                  showModes={false}
                  status={status}
                  onSubmit={(message) => send(message.text)}
                  onStop={onStop}
                  placeholder={empty ? labels.placeholder : labels.replyPlaceholder}
                  labels={labels.composer}
                  className="max-w-none"
                />
                <div className="flex justify-end px-1">
                  <ContextWindowMeter
                    variant="inline"
                    data={{ ...data.context, model }}
                    warnAt={0.8}
                    locale={locale}
                    labels={labels.contextMeter}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <HistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          rtl={rtl}
          labels={labels}
        >
          {history(false)}
        </HistoryDrawer>
      </div>
    </MotionConfig>
  );
}

function AIChatSkeleton({
  data,
  sidebarOpen,
  defaultSidebarOpen = true,
  labels: labelOverrides,
  className,
  skeleton,
}: Omit<AIChatProps, "loading">) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const open = sidebarOpen ?? defaultSidebarOpen;
  const messageCount = skeleton?.count ?? data?.messages.length ?? 4;
  const conversationCount = data?.conversations.length ?? 6;

  return (
    <SkeletonGroup
      label={labels.loading}
      className={cn(
        "@container relative flex h-full w-full overflow-hidden bg-background text-foreground",
        className,
      )}
    >
      <aside
        aria-hidden="true"
        className="hidden shrink-0 overflow-hidden @4xl:block"
        style={{ width: open ? 288 : 0 }}
      >
        <div className="h-full w-72 overflow-hidden p-3 pe-0">
          <AIHistorySkeleton count={conversationCount} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3 @md:px-5">
          <Skeleton className="size-9 shrink-0 rounded-xl @4xl:hidden" />
          {!open && <Skeleton className="hidden size-9 shrink-0 rounded-xl @4xl:block" />}
          <Skeleton className="h-4 w-44 max-w-[45%]" />
          <Skeleton className="hidden h-5 w-20 shrink-0 rounded-full @md:block" />
          <div className="ms-auto flex items-center gap-1.5">
            {messageCount > 0 && <Skeleton className="size-9 rounded-xl" />}
            <Skeleton className="size-7 rounded-full" />
          </div>
        </header>

        {/* The body keeps the screen's single conversation scroll; the dock does not scroll. */}
        <div className="relative min-h-0 flex-1">
          <div className="h-full overflow-x-hidden overflow-y-auto overscroll-contain">
            <div
              className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 px-4 py-5 @md:px-5"
              style={{ paddingBottom: 164 }}
            >
              {Array.from({ length: messageCount }, (_, i) => (
                <AIChatMessageSkeleton key={i} index={i} />
              ))}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-background before:to-transparent">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 pt-1 pb-3 @md:px-5 @md:pb-5">
              <ComposerSkeleton />
              <div className="flex justify-end px-1">
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonGroup>
  );
}

const historyWidths = ["w-40", "w-32", "w-44", "w-28", "w-36"] as const;

const historyRow = (index: number) => (
  <div className="flex h-9 items-center rounded-xl px-2.5">
    <Skeleton className={cn("h-3", historyWidths[index % historyWidths.length])} />
  </div>
);

/** Matches ConversationList without creating a second loading announcement. */
function AIHistorySkeleton({ count }: { count: number }) {
  const firstCount = Math.ceil(count / 2);
  const secondCount = count - firstCount;
  return (
    <div aria-hidden="true" className="w-full rounded-[1.375rem] bg-surface p-1.5">
      <div className="flex items-center gap-3 ps-1.5 pe-3.5 pt-1.5 pb-3">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-4 w-16 flex-1" />
        <Skeleton className="size-8 rounded-xl" />
        <Skeleton className="size-8 rounded-xl" />
      </div>
      <div className="px-1.5 pb-2.5">
        <Skeleton className="h-9 w-full rounded-full" />
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-surface-inset p-1.5">
        {count > 0 && (
          <div className="px-2.5 pt-1 pb-1">
            <Skeleton className="h-3 w-20" />
          </div>
        )}
        <div className="flex flex-col gap-px">
          {Array.from({ length: firstCount }, (_, i) => (
            <div key={i}>{historyRow(i)}</div>
          ))}
        </div>
        {secondCount > 0 && (
          <>
            <div className="px-2.5 pt-1 pb-1">
              <Skeleton className="h-3 w-20" />
            </div>
            <div className="flex flex-col gap-px">
              {Array.from({ length: secondCount }, (_, i) => (
                <div key={i}>{historyRow(firstCount + i)}</div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const screenRoles = ["user", "assistant", "assistant", "user", "assistant"] as const;
const screenUserWidths = ["w-52", "w-40", "w-64"] as const;
const screenAssistantLines = [
  ["w-11/12", "w-4/5", "w-3/5"],
  ["w-4/5", "w-11/12"],
  ["w-11/12", "w-3/5", "w-2/5"],
] as const;

function AIChatMessageSkeleton({ index }: { index: number }) {
  const user = screenRoles[index % screenRoles.length] === "user";
  if (user) {
    return (
      <div aria-hidden="true" className={cn("flex gap-2.5", index > 0 && "mt-4")}>
        <div className="flex-1" />
        <div className="flex max-w-[80%] flex-col items-end gap-1">
          <Skeleton className="h-3 w-20" />
          <div className="rounded-2xl rounded-se-md bg-surface-raised px-3.5 py-2">
            <Skeleton
              className={cn("h-3.5", screenUserWidths[index % screenUserWidths.length])}
            />
          </div>
        </div>
        <Skeleton className="size-7 shrink-0 rounded-full" />
      </div>
    );
  }

  const lines = screenAssistantLines[index % screenAssistantLines.length];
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
        {index % 5 === 2 && <Skeleton className="mt-2 h-24 w-full rounded-2xl" />}
      </div>
    </div>
  );
}

/** Inert composer geometry: textarea, shortcuts and send row inside the usual shell. */
function ComposerSkeleton() {
  return (
    <div aria-hidden="true" className="rounded-[1.375rem] bg-surface p-1.5">
      <div className="rounded-2xl bg-surface-inset">
        <div className="min-h-16 px-4 pt-3 pb-1">
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex items-center gap-2 ps-4 pe-2 pb-2">
          <Skeleton className="h-3 w-28 flex-1" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * History as a drawer that stays inside the screen (not a page-level portal), so
 * it behaves the same full screen and inside a scaled preview.
 */
function HistoryDrawer({
  open,
  onClose,
  rtl,
  labels,
  children,
}: {
  open: boolean;
  onClose: () => void;
  rtl: boolean;
  labels: AIChatLabels;
  children: React.ReactNode;
}) {
  // Slides in from the start edge.
  const offscreen = rtl ? "105%" : "-105%";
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
            aria-label={labels.closeHistory}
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
            aria-label={labels.chatHistory}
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
            className="absolute inset-y-2 start-2 flex w-[min(20rem,calc(100%-3rem))] flex-col overflow-y-auto rounded-[1.5rem] bg-background p-1.5 outline-none"
          >
            <div className="flex justify-end px-1.5 pt-1.5">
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
