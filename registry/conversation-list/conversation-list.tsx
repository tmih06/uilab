// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { listRowClasses } from "@/components/ui/list-row";
import { useLabels } from "@/components/ui/i18n";
import {
  Archive,
  ArrowUUpLeft,
  ChatsCircle,
  DotsThree,
  NotePencil,
  PencilSimple,
  PushPin,
  PushPinSlash,
  Trash,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Button, IconButton, Pressable } from "@/components/ui/action-button";
import { Menu } from "@/components/ui/action-menu";
import type { MenuGroup, MenuItem } from "@/components/ui/action-menu";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Spinner } from "@/components/ui/loader";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { SearchField } from "@/components/ui/text-field";
import { useHydrated } from "@/lib/component-utils";
import { enter, exit } from "@/lib/motion-tokens";
import { fieldClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export type Conversation = {
  id: string;
  title: string;
  /** ISO timestamp of the last message; drives the date groups. */
  updatedAt: string;
  pinned?: boolean;
  /** The agent is still working in this chat. */
  running?: boolean;
};

export type ConversationListSkeletonOptions = {
  /** Number of row placeholders before the real cardinality is known. */
  count?: number;
};

export type ConversationListProps = {
  /** Pass null while the chats are loading. */
  data: Array<Conversation> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: ConversationListSkeletonOptions;
  activeId?: string;
  onSelect?: (conversation: Conversation) => void;
  onNew?: () => void;
  onRename?: (conversation: Conversation, title: string) => void;
  onPin?: (conversation: Conversation, pinned: boolean) => void;
  /** Called once the undo window closes. */
  onArchive?: (conversation: Conversation) => void;
  onDelete?: (conversation: Conversation) => void;
  undoMs?: number;
  /** `compact` lists titles only, without search or group labels. */
  variant?: "sidebar" | "compact";
  /** Reference time for the date groups (ISO). Defaults to now. */
  now?: string;
  /** Extra control in the header next to New chat, e.g. a hide-sidebar toggle. */
  headerAction?: React.ReactNode;
  /** UI strings, for translating. */
  labels?: Partial<ConversationListLabels>;
  className?: string;
};

export type ConversationGroup =
  | "pinned"
  | "today"
  | "yesterday"
  | "week"
  | "older"
  | "recent";

export type ConversationListLabels = {
  /** Screen-reader announcement while the chats are loading. */
  loading: string;
  chats: string;
  newChat: string;
  search: string;
  clearSearch: string;
  noResults: string;
  tryAnother: string;
  empty: string;
  /** Date group headings. "recent" shows only before hydration. */
  groups: Record<ConversationGroup, string>;
  /** Screen-reader name of the spinner on a running chat. */
  agentWorking: string;
  archived: (title: string) => string;
  deleted: (title: string) => string;
  undo: string;
  /** Announced to screen readers after a removal. */
  archivedStatus: (title: string) => string;
  deletedStatus: (title: string) => string;
  /** Screen-reader name of the rename field. */
  chatTitle: string;
  /** Screen-reader name of a row's menu button. */
  actionsFor: (title: string) => string;
  pin: string;
  unpin: string;
  rename: string;
  archive: string;
  delete: string;
};

const defaultLabels: ConversationListLabels = {
  loading: "Loading chats",
  chats: "Chats",
  newChat: "New chat",
  search: "Search chats",
  clearSearch: "Clear search",
  noResults: "No chats found",
  tryAnother: "Try a different search.",
  empty: "No chats yet",
  groups: {
    pinned: "Pinned",
    today: "Today",
    yesterday: "Yesterday",
    week: "Previous 7 days",
    older: "Older",
    recent: "Recent",
  },
  agentWorking: "Agent working",
  archived: (title) => `Archived “${title}”`,
  deleted: (title) => `Deleted “${title}”`,
  undo: "Undo",
  archivedStatus: (title) => `Archived ${title}. Undo available.`,
  deletedStatus: (title) => `Deleted ${title}. Undo available.`,
  chatTitle: "Chat title",
  actionsFor: (title) => `Actions for ${title}`,
  pin: "Pin",
  unpin: "Unpin",
  rename: "Rename",
  archive: "Archive",
  delete: "Delete",
};

const Labels = createContext(defaultLabels);

type Removal = { conversation: Conversation; action: "archive" | "delete" };

const DAY = 86_400_000;

function groupOf(c: Conversation, now: Date): ConversationGroup {
  if (c.pinned) {
    return "pinned";
  }
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const t = new Date(c.updatedAt).getTime();
  if (t >= start.getTime()) {
    return "today";
  }
  if (t >= start.getTime() - DAY) {
    return "yesterday";
  }
  if (t >= start.getTime() - 7 * DAY) {
    return "week";
  }
  return "older";
}
const ORDER: Array<ConversationGroup> = [
  "pinned",
  "today",
  "yesterday",
  "week",
  "older",
  "recent",
];

// Day groups depend on the viewer's time zone, which prerendered HTML can't know.
// Until hydration finishes everything unpinned sits under "Recent", so server and
// first client render match; the real groups appear right after.
export function ConversationList({
  data,
  loading = false,
  skeleton,
  ...props
}: ConversationListProps) {
  const scaffoldLabels = useLabels("conversation-list", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <ConversationListLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <ConversationListSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <ConversationListLoaded {...props} data={data} />;
}

function ConversationListLoaded({
  data,
  activeId,
  onSelect,
  onNew,
  onRename,
  onPin,
  onArchive,
  onDelete,
  undoMs = 5000,
  variant = "sidebar",
  headerAction,
  now,
  labels: labelOverrides,
  className,
}: Omit<ConversationListProps, "data" | "loading" | "skeleton"> & {
  data: Array<Conversation>;
}) {
  const labels = useLabels("conversation-list", defaultLabels, labelOverrides);
  const compact = variant === "compact";
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Removal | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // Commit a removal once its undo window closes.
  useEffect(() => {
    if (!removed) {
      return;
    }
    const timer = setTimeout(() => {
      (removed.action === "archive" ? onArchive : onDelete)?.(removed.conversation);
      setRemoved(null);
    }, undoMs);
    return () => clearTimeout(timer);
  }, [removed, undoMs, onArchive, onDelete]);

  const remove = (conversation: Conversation, action: Removal["action"]) => {
    // A pending removal commits right away when another one starts.
    if (removed) {
      (removed.action === "archive" ? onArchive : onDelete)?.(removed.conversation);
    }
    setRemoved({ conversation, action });
    setMenu(null);
  };

  const hydrated = useHydrated();
  const ref = now ? new Date(now) : new Date();
  const visible = data
    .filter((c) => c.id !== removed?.conversation.id)
    .filter((c) => !query || c.title.toLowerCase().includes(query.toLowerCase()));
  const groups = compact
    ? [{ key: "all", name: "", items: visible }]
    : ORDER.flatMap((key) => {
        const items = visible.filter(
          (c) => (hydrated || c.pinned ? groupOf(c, ref) : "recent") === key,
        );
        return items.length ? [{ key, name: labels.groups[key], items }] : [];
      });

  // Arrow keys move between rows; Enter opens the focused one (native button).
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      return;
    }
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    // Widening to `Element` compares by reference without narrowing
    // `activeElement`, which need not be an HTMLElement here.
    const active = document.activeElement;
    const i = active === null ? -1 : (rows as ReadonlyArray<Element>).indexOf(active);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? rows.length - 1
          : i + (e.key === "ArrowDown" ? 1 : -1);
    if (rows[next]) {
      e.preventDefault();
      rows[next].focus();
    }
  };

  return (
    <Labels.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <Shell className={cn("w-full", compact ? "max-w-60" : "max-w-72", className)}>
          <ShellHeader
            icon={ChatsCircle}
            title={labels.chats}
            aside={
              (onNew || headerAction) && (
                <span className="flex items-center gap-1">
                  {headerAction}
                  {onNew && (
                    <IconButton
                      icon={NotePencil}
                      label={labels.newChat}
                      variant="secondary"
                      onClick={onNew}
                    />
                  )}
                </span>
              )
            }
          />
          {!compact && (
            <div className="px-1.5 pb-2.5">
              <SearchField
                placeholder={labels.search}
                labels={{ clear: labels.clearSearch }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
              />
            </div>
          )}
          <Panel ref={list} onKeyDown={onKeyDown} className="flex flex-col gap-3 p-1.5">
            {groups.length === 0 && (
              <EmptyState
                compact
                icon={query ? MagnifyingGlass : ChatsCircle}
                title={query ? labels.noResults : labels.empty}
                description={query ? labels.tryAnother : undefined}
              />
            )}
            {groups.map((group) => (
              <section key={group.key} aria-label={group.name || labels.chats}>
                {group.name && (
                  <h4 className="px-2.5 pt-1 pb-1 text-xs font-medium text-muted-foreground">
                    {group.name}
                  </h4>
                )}
                <ul className="flex flex-col gap-px">
                  <AnimatePresence initial={false}>
                    {group.items.map((c) => (
                      <motion.li
                        key={c.id}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto", transition: enter }}
                        exit={{ opacity: 0, height: 0, transition: exit }}
                        className="group relative"
                      >
                        {renaming === c.id ? (
                          <RenameField
                            initial={c.title}
                            onDone={(title) => {
                              setRenaming(null);
                              if (title && title !== c.title) {
                                onRename?.(c, title);
                              }
                            }}
                          />
                        ) : (
                          <Pressable
                            data-row
                            aria-current={c.id === activeId ? "page" : undefined}
                            onClick={() => onSelect?.(c)}
                            className={cn(
                              listRowClasses({ current: c.id === activeId }),
                              "h-9 gap-2 pe-9 active:scale-[0.99]",
                              c.id === activeId ? "font-medium" : "text-foreground/80",
                            )}
                          >
                            <span className="min-w-0 flex-1 truncate">{c.title}</span>
                            {c.running && (
                              <Spinner
                                size="sm"
                                label={labels.agentWorking}
                                className="text-brand"
                              />
                            )}
                          </Pressable>
                        )}
                        {renaming !== c.id && (
                          <RowMenu
                            conversation={c}
                            open={menu === c.id}
                            onOpenChange={(open) => setMenu(open ? c.id : null)}
                            onPin={onPin && (() => (onPin(c, !c.pinned), setMenu(null)))}
                            onRename={
                              onRename && (() => (setRenaming(c.id), setMenu(null)))
                            }
                            onArchive={onArchive && (() => remove(c, "archive"))}
                            onDelete={onDelete && (() => remove(c, "delete"))}
                          />
                        )}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </Panel>
          <AnimatePresence>
            {removed && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                className="flex items-center gap-2 px-3 pt-2.5 pb-1.5 text-[0.8125rem]"
              >
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {(removed.action === "archive" ? labels.archived : labels.deleted)(
                    removed.conversation.title,
                  )}
                </span>
                <Button
                  variant="raised"
                  onClick={() => setRemoved(null)}
                  className="h-7 gap-1 px-2.5"
                >
                  <ArrowUUpLeft
                    weight="bold"
                    className="size-3.5 rtl:-scale-x-100"
                    aria-hidden="true"
                  />
                  {labels.undo}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
          <p role="status" aria-live="polite" className="sr-only">
            {removed
              ? (removed.action === "archive"
                  ? labels.archivedStatus
                  : labels.deletedStatus)(removed.conversation.title)
              : ""}
          </p>
        </Shell>
      </MotionConfig>
    </Labels.Provider>
  );
}

const conversationTitleWidths = ["w-3/5", "w-4/5", "w-2/3"];

function ConversationRowSkeleton({ index }: { index: number }) {
  return (
    <div className="flex h-9 items-center rounded-xl px-2.5">
      <Skeleton
        className={cn(
          "h-3",
          conversationTitleWidths[index % conversationTitleWidths.length],
        )}
      />
    </div>
  );
}

function ConversationGroupSkeleton() {
  return (
    <div className="px-2.5 pt-1 pb-1">
      <Skeleton className="h-3 w-20" />
    </div>
  );
}

function ConversationListSkeleton({
  data,
  onNew,
  variant = "sidebar",
  headerAction,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<ConversationListProps, "loading">) {
  const labels = useLabels("conversation-list", defaultLabels, labelOverrides);
  const compact = variant === "compact";
  const count = skeleton?.count ?? data?.length ?? (compact ? 5 : 7);
  const firstCount = compact ? count : Math.ceil(count / 2);
  const secondCount = count - firstCount;

  return (
    <Shell className={cn("w-full", compact ? "max-w-60" : "max-w-72", className)}>
      <ShellHeader
        icon={ChatsCircle}
        title={labels.chats}
        aside={
          (onNew || headerAction) && (
            <span className="flex items-center gap-1">
              {headerAction}
              {onNew && (
                <IconButton
                  icon={NotePencil}
                  label={labels.newChat}
                  variant="secondary"
                  onClick={onNew}
                />
              )}
            </span>
          )
        }
      />
      {!compact && (
        <div className="px-1.5 pb-2.5">
          <Skeleton className="h-9 w-full rounded-full" />
        </div>
      )}
      <SkeletonGroup label={labels.loading}>
        <Panel className="flex flex-col gap-3 p-1.5">
          {!compact && count > 0 && <ConversationGroupSkeleton />}
          <div className="flex flex-col gap-px">
            {Array.from({ length: firstCount }, (_, i) => (
              <ConversationRowSkeleton key={i} index={i} />
            ))}
          </div>
          {!compact && secondCount > 0 && (
            <>
              <ConversationGroupSkeleton />
              <div className="flex flex-col gap-px">
                {Array.from({ length: secondCount }, (_, i) => (
                  <ConversationRowSkeleton key={i} index={firstCount + i} />
                ))}
              </div>
            </>
          )}
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}

function RenameField({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (title: string | null) => void;
}) {
  const labels = useContext(Labels);
  const [value, setValue] = useState(initial);
  return (
    <input
      aria-label={labels.chatTitle}
      autoFocus
      dir="auto"
      value={value}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          onDone(value.trim());
        }
        if (e.key === "Escape") {
          onDone(null);
        }
      }}
      className={cn(fieldClasses(), "rounded-xl px-2.5 text-[0.8125rem]")}
    />
  );
}

function RowMenu({
  conversation,
  open,
  onOpenChange,
  onPin,
  onRename,
  onArchive,
  onDelete,
}: {
  conversation: Conversation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPin?: () => void;
  onRename?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
}) {
  const labels = useContext(Labels);
  const main: Array<MenuItem> = [
    onPin && {
      id: "pin",
      label: conversation.pinned ? labels.unpin : labels.pin,
      icon: conversation.pinned ? PushPinSlash : PushPin,
      onSelect: onPin,
    },
    onRename && {
      id: "rename",
      label: labels.rename,
      icon: PencilSimple,
      onSelect: onRename,
    },
    onArchive && {
      id: "archive",
      label: labels.archive,
      icon: Archive,
      onSelect: onArchive,
    },
  ].filter((item): item is Exclude<typeof item, undefined> => !!item);
  const groups: Array<MenuGroup> = [
    { id: "main", items: main },
    ...(onDelete
      ? [
          {
            id: "danger",
            items: [
              {
                id: "delete",
                label: labels.delete,
                icon: Trash,
                destructive: true,
                onSelect: onDelete,
              },
            ],
          },
        ]
      : []),
  ].filter((group) => group.items.length);

  if (!groups.length) {
    return null;
  }
  return (
    <div className="absolute end-1 top-1/2 -translate-y-1/2">
      <Menu
        open={open}
        onOpenChange={onOpenChange}
        align="end"
        groups={groups}
        trigger={
          <IconButton
            icon={DotsThree}
            iconWeight="bold"
            label={labels.actionsFor(conversation.title)}
            className={cn(
              "pointer-events-none size-7 opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
              open && "pointer-events-auto opacity-100",
            )}
          />
        }
      />
    </div>
  );
}
