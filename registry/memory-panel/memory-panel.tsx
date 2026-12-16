// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowUUpLeft,
  Brain,
  PencilSimple,
  PushPin,
  Trash,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { TextMorph } from "@/components/ui/text-morph";
import { Segmented } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { SearchField } from "@/components/ui/text-field";
import { exit as quickExit } from "@/lib/motion-tokens";
import { fieldClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export type MemoryScope = "user" | "project" | "session";

export type Memory = {
  id: string;
  text: string;
  scope: MemoryScope;
  /** Where it came from, such as "from chat · 2d ago". */
  source?: string;
  pinned?: boolean;
  /** Shows a "New" pill, for memories added during this session. */
  isNew?: boolean;
};

export type MemoryPanelSkeletonOptions = {
  /** Number of memory row placeholders before the real cardinality is known. */
  count?: number;
};

export type MemoryPanelProps = {
  /** Pass null while the memories are loading. */
  data: Array<Memory> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: MemoryPanelSkeletonOptions;
  onEdit?: (memory: Memory, text: string) => void;
  onForget?: (memory: Memory) => void;
  /** Called when the user undoes a Forget within the undo window. */
  onUndo?: (memory: Memory) => void;
  /** How long the Undo pill stays, in ms. */
  undoMs?: number;
  /** `panel` has search and scope filters; `compact` is a dense list. */
  variant?: "panel" | "compact";
  title?: string;
  /** UI strings, for translating the panel. */
  labels?: Partial<MemoryPanelLabels>;
  className?: string;
};

export type MemoryPanelLabels = {
  /** Screen-reader announcement while the panel is loading. */
  loading: string;
  /** Used when `title` is left out. */
  title: string;
  /** Count in the header; `count` is the animated number. */
  count: (count: ReactNode, total: number) => ReactNode;
  search: string;
  searchMemories: string;
  clearSearch: string;
  scope: string;
  scopes: Record<MemoryScope | "all", string>;
  noMatch: string;
  noMatchHint: string;
  empty: string;
  emptyHint: string;
  footer: string;
  undo: string;
  /** Announcements. */
  forgot: (text: string) => string;
  restored: string;
  updated: string;
  editField: string;
  new: string;
  pinned: string;
  editHint: string;
  edit: (text: string) => string;
  forget: (text: string) => string;
};

const defaultLabels: MemoryPanelLabels = {
  loading: "Loading memories",
  title: "Memory",
  count: (count, total) => (
    <>
      {count} {total === 1 ? "memory" : "memories"}
    </>
  ),
  search: "Search",
  searchMemories: "Search memories",
  clearSearch: "Clear search",
  scope: "Scope",
  scopes: { all: "All", user: "User", project: "Project", session: "Session" },
  noMatch: "No memories match",
  noMatchHint: "Try another search or scope.",
  empty: "Nothing remembered yet",
  emptyHint: "Memories appear as the agent learns.",
  footer: "The agent reads these at the start of every run.",
  undo: "Undo forget",
  forgot: (text) => `Forgot “${text}”. Undo available.`,
  restored: "Memory restored",
  updated: "Memory updated",
  editField: "Edit memory",
  new: "New",
  pinned: "Pinned",
  editHint: "Enter to save · Esc to cancel",
  edit: (text) => `Edit “${text}”`,
  forget: (text) => `Forget “${text}”`,
};

const LabelsContext = createContext(defaultLabels);

const scopes: Array<MemoryScope | "all"> = ["all", "user", "project", "session"];

const scopeTone = { user: "brand", project: "neutral", session: "neutral" } as const;
// Project has no status tone of its own: a purple tint on the neutral pill.
const projectTint = "bg-[#bf5af2]/15 text-[#a347d6] dark:text-[#d08cf5]";

const spring = { type: "spring", duration: 0.35, bounce: 0 } as const;
// Exits are quicker than entrances: the user asked for it, the UI just confirms.
const exit = { ...quickExit, duration: 0.18 } as const;

export function MemoryPanel({
  data,
  loading = false,
  skeleton,
  ...props
}: MemoryPanelProps) {
  const scaffoldLabels = useLabels("memory-panel", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <MemoryPanelLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <MemoryPanelSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <MemoryPanelLoaded {...props} data={data} />;
}

function MemoryPanelLoaded({
  data,
  onEdit,
  onForget,
  onUndo,
  undoMs = 5000,
  variant = "panel",
  title: titleProp,
  labels: labelOverrides,
  className,
}: Omit<MemoryPanelProps, "data" | "loading" | "skeleton"> & { data: Array<Memory> }) {
  const labels = useLabels("memory-panel", defaultLabels, labelOverrides);
  const title = titleProp ?? labels.title;
  const compact = variant === "compact";
  const list = useRef<HTMLUListElement>(null);
  // Forgotten rows slide out toward the start edge.
  const [rtl, setRtl] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<MemoryScope | "all">("all");
  const [hidden, setHidden] = useState<Array<string>>([]);
  const [undo, setUndo] = useState<Memory | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMounted(true);
      setRtl(!!list.current && getComputedStyle(list.current).direction === "rtl");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The Forget is committed (onForget) only after the undo window closes.
  useEffect(() => {
    if (!undo) {
      return;
    }
    const timer = setTimeout(() => {
      onForget?.(undo);
      setUndo(null);
    }, undoMs);
    return () => clearTimeout(timer);
  }, [undo, undoMs, onForget]);

  const forget = (memory: Memory) => {
    if (undo) {
      onForget?.(undo);
    }
    setHidden((h) => [...h, memory.id]);
    setUndo(memory);
    setAnnouncement(labels.forgot(memory.text));
  };

  const restore = () => {
    if (!undo) {
      return;
    }
    setHidden((h) => h.filter((id) => id !== undo.id));
    onUndo?.(undo);
    setAnnouncement(labels.restored);
    setUndo(null);
  };

  const q = query.trim().toLowerCase();
  const visible = data.filter(
    (m) =>
      !hidden.includes(m.id) &&
      (scope === "all" || m.scope === scope) &&
      (!q || m.text.toLowerCase().includes(q)),
  );
  const total = data.filter((m) => !hidden.includes(m.id)).length;

  return (
    <LabelsContext.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <Shell
          aria-label={title}
          className={cn(compact ? "max-w-md" : "max-w-lg", className)}
        >
          <ShellHeader
            icon={Brain}
            title={title}
            aside={
              <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                {labels.count(<TextMorph value={String(total)} />, total)}
              </span>
            }
          />

          {!compact && (
            <div className="flex flex-col gap-2 px-1.5 pb-2.5 @md:flex-row @md:items-center">
              <SearchField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
                placeholder={labels.search}
                aria-label={labels.searchMemories}
                labels={{ clear: labels.clearSearch }}
                className="flex-1"
              />
              <Segmented
                label={labels.scope}
                options={scopes.map((value) => ({ value, label: labels.scopes[value] }))}
                value={scope}
                onValueChange={setScope}
              />
            </div>
          )}

          <Panel className="p-1.5">
            <ul ref={list} className="flex flex-col">
              <AnimatePresence>
                {visible.map((memory, i) => (
                  <motion.li
                    key={memory.id}
                    layout
                    // First paint cascades the rows in 40ms apart; later additions grow in.
                    initial={
                      mounted
                        ? { opacity: 0, height: 0 }
                        : { opacity: 0, y: 6, height: "auto" }
                    }
                    animate={{
                      opacity: 1,
                      height: "auto",
                      y: 0,
                      transition: { ...spring, delay: mounted ? 0 : i * 0.04 },
                    }}
                    exit={{ opacity: 0, height: 0, x: rtl ? 16 : -16, transition: exit }}
                    className="overflow-hidden"
                  >
                    <MemoryRow
                      memory={memory}
                      compact={compact}
                      editing={editing === memory.id}
                      onStartEdit={() => setEditing(memory.id)}
                      onCancel={() => setEditing(null)}
                      onSave={(text) => {
                        setEditing(null);
                        if (text !== memory.text) {
                          onEdit?.(memory, text);
                          setAnnouncement(labels.updated);
                        }
                      }}
                      onForget={() => forget(memory)}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {visible.length === 0 && (
              <EmptyState
                compact
                icon={q || scope !== "all" ? MagnifyingGlass : Brain}
                title={q || scope !== "all" ? labels.noMatch : labels.empty}
                description={q || scope !== "all" ? labels.noMatchHint : labels.emptyHint}
              />
            )}
          </Panel>

          <footer className="flex min-h-11 items-center justify-between gap-3 py-1.5 ps-3.5 pe-1.5 text-[0.8125rem] text-muted-foreground">
            <p>{labels.footer}</p>
            <AnimatePresence>
              {undo && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6, transition: exit }}
                  transition={spring}
                >
                  <Button
                    icon={ArrowUUpLeft}
                    iconWeight="bold"
                    onClick={restore}
                    className="rtl:[&_svg]:-scale-x-100"
                  >
                    {labels.undo}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </footer>
          <p role="status" aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </Shell>
      </MotionConfig>
    </LabelsContext.Provider>
  );
}

function MemoryPanelSkeleton({
  data,
  variant = "panel",
  title: titleProp,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<MemoryPanelProps, "loading">) {
  const labels = useLabels("memory-panel", defaultLabels, labelOverrides);
  const title = titleProp ?? labels.title;
  const compact = variant === "compact";
  const count = skeleton?.count ?? data?.length ?? 4;

  return (
    <Shell
      aria-label={title}
      className={cn(compact ? "max-w-md" : "max-w-lg", className)}
    >
      <ShellHeader icon={Brain} title={title} aside={<Skeleton className="h-4 w-16" />} />
      {!compact && (
        <div className="flex flex-col gap-2 px-1.5 pb-2.5 @md:flex-row @md:items-center">
          <Skeleton className="h-9 flex-1 rounded-full" />
          <Skeleton className="h-9 w-64 max-w-full rounded-full" />
        </div>
      )}
      <SkeletonGroup label={labels.loading}>
        <Panel className="p-1.5">
          <ul className="flex flex-col">
            {Array.from({ length: count }, (_, i) => (
              <li key={i} className={cn("px-2.5", compact ? "py-2" : "py-2.5")}>
                <Skeleton className={cn("h-3.5", lineWidths[i % lineWidths.length])} />
                <div className="mt-2 flex items-center gap-1.5">
                  <Skeleton className="h-5 w-14 rounded-full" />
                  {!compact && <Skeleton className="h-3 w-20" />}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </SkeletonGroup>
      <footer className="flex min-h-11 items-center justify-between gap-3 py-1.5 ps-3.5 pe-1.5 text-[0.8125rem] text-muted-foreground">
        <p>{labels.footer}</p>
      </footer>
    </Shell>
  );
}

// Deterministic variation, so rows don't all end at the same edge.
const lineWidths = ["w-11/12", "w-4/5", "w-2/3", "w-5/6"];

function MemoryRow({
  memory,
  compact,
  editing,
  onStartEdit,
  onCancel,
  onSave,
  onForget,
}: {
  memory: Memory;
  compact: boolean;
  editing: boolean;
  onStartEdit: () => void;
  onCancel: () => void;
  onSave: (text: string) => void;
  onForget: () => void;
}) {
  const labels = useContext(LabelsContext);
  const [draft, setDraft] = useState(memory.text);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) {
      return;
    }
    const el = field.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  return (
    <div
      className={cn(
        "group flex gap-3 rounded-xl px-2.5 transition-colors focus-within:bg-tint-faint hover:bg-tint-faint",
        compact ? "py-2" : "py-2.5",
      )}
    >
      <div className="min-w-0 flex-1">
        {editing ? (
          <textarea
            ref={field}
            value={draft}
            rows={2}
            aria-label={labels.editField}
            // Memories are the user's own text, in whatever language they wrote.
            dir="auto"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (draft.trim()) {
                  onSave(draft.trim());
                }
              } else if (e.key === "Escape") {
                e.preventDefault();
                onCancel();
              }
            }}
            onBlur={onCancel}
            className={cn(
              fieldClasses({ multiline: true }),
              "resize-none rounded-lg px-2.5 py-1.5 leading-normal",
            )}
          />
        ) : (
          <p
            dir="auto"
            className={cn("text-pretty", compact ? "text-[0.8125rem]" : "text-sm")}
          >
            {memory.text}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <StatusPill
            size="sm"
            tone={scopeTone[memory.scope]}
            className={cn("text-xs", memory.scope === "project" && projectTint)}
          >
            {labels.scopes[memory.scope]}
          </StatusPill>
          {memory.isNew && (
            <StatusPill size="sm" tone="positive" className="text-xs">
              {labels.new}
            </StatusPill>
          )}
          {memory.pinned && (
            <span className="inline-flex items-center gap-1">
              <PushPin weight="fill" className="size-3" aria-hidden="true" />
              {labels.pinned}
            </span>
          )}
          {memory.source && !compact && <span>{memory.source}</span>}
          {editing && <span className="ms-auto">{labels.editHint}</span>}
        </div>
      </div>
      {!editing && (
        <div className="flex shrink-0 items-start gap-0.5 opacity-100 transition-opacity [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:pointer-events-auto [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:opacity-100">
          <IconButton
            icon={PencilSimple}
            label={labels.edit(memory.text)}
            onClick={() => {
              setDraft(memory.text);
              onStartEdit();
            }}
            className="size-7"
          />
          <IconButton
            icon={Trash}
            label={labels.forget(memory.text)}
            onClick={onForget}
            className="size-7 hover:bg-negative/15 hover:text-negative"
          />
        </div>
      )}
    </div>
  );
}
