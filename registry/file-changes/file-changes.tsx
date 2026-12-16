// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { CaretRight, Check, Folder } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Button, Pressable } from "@/components/ui/action-button";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { TextMorph } from "@/components/ui/text-morph";
import { Segmented } from "@/components/ui/segmented-control";
import { Inset, Panel, Shell } from "@/components/ui/surface";
import { enter } from "@/lib/motion-tokens";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type FileStatus = "added" | "modified" | "deleted" | "renamed";

export type DiffLine = { type: "add" | "remove" | "context"; text: string };

export type DiffHunk = {
  id: string;
  oldStart: number;
  newStart: number;
  lines: Array<DiffLine>;
};

export type FileChange = {
  id: string;
  path: string;
  /** Previous path for renamed files. */
  from?: string;
  status: FileStatus;
  hunks: Array<DiffHunk>;
};

/** Hunk ids to keep, per file id. Hunks left out are reverted. */
export type HunkSelection = Record<string, Array<string>>;

export type FileChangesSkeletonOptions = {
  /** Number of file placeholders in the tree or tab row before the real cardinality is known. */
  count?: number;
};

export type FileChangesProps = {
  /** Pass null while the changes are loading. */
  data: Array<FileChange> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: FileChangesSkeletonOptions;
  /** `split` shows a file tree beside the hunks; `stacked` puts file tabs on top. */
  view?: "split" | "stacked";
  defaultSelectedId?: string;
  /** Controls the open file. */
  selectedId?: string;
  onSelectedChange?: (fileId: string) => void;
  onHunkChange?: (fileId: string, hunkId: string, keep: boolean) => void;
  onApply: (selection: HunkSelection) => void;
  onDiscard?: () => void;
  /** Puts the Apply button in its loading state. */
  applying?: boolean;
  /** UI strings, for translating the review. */
  labels?: Partial<FileChangesLabels>;
  className?: string;
};

export type FileChangesLabels = {
  /** Screen-reader announcement while the changes are loading. */
  loading: string;
  status: Record<FileStatus, string>;
  /** Hunk header, e.g. "Line 12". */
  line: (n: number) => string;
  reverted: string;
  /** Screen-reader name of a hunk. */
  hunk: (n: number) => string;
  keepOrRevert: string;
  keep: string;
  revert: string;
  /** Screen-reader prefixes of diff lines. */
  added: string;
  removed: string;
  /** Name of the top folder in the tree. */
  root: string;
  /** Previous path of a renamed file. */
  from: (path: string) => string;
  files: string;
  region: string;
  empty: string;
  kept: string;
  revertedStatus: string;
  applyingStatus: (kept: number, total: number) => string;
  /** Footer line; `roll` renders an animated number (`strong` for the hunk count). */
  summary: (
    kept: number,
    total: number,
    files: number,
    roll: (value: string, strong?: boolean) => ReactNode,
  ) => ReactNode;
  discard: string;
  apply: string;
  applying: string;
};

const defaultLabels: FileChangesLabels = {
  loading: "Loading file changes",
  status: {
    added: "Added",
    modified: "Modified",
    deleted: "Deleted",
    renamed: "Renamed",
  },
  line: (n) => `Line ${n}`,
  reverted: "Reverted",
  hunk: (n) => `Lines from ${n}`,
  keepOrRevert: "Keep or revert this hunk",
  keep: "Keep",
  revert: "Revert",
  added: "Added: ",
  removed: "Removed: ",
  root: "root",
  from: (path) => `from ${path}`,
  files: "Changed files",
  region: "File changes",
  empty: "No changes to review",
  kept: "Hunk kept",
  revertedStatus: "Hunk reverted",
  applyingStatus: (kept, total) => `Applying ${kept} of ${total} hunks`,
  summary: (kept, total, files, roll) => (
    <>
      Applying {roll(`${kept} of ${total}`, true)} hunks across {roll(String(files))}{" "}
      {files === 1 ? "file" : "files"}
    </>
  ),
  discard: "Discard all",
  apply: "Apply",
  applying: "Applying…",
};

const Labels = createContext(defaultLabels);

const statuses = {
  added: { letter: "A", className: "bg-positive/15 text-positive" },
  modified: { letter: "M", className: "bg-brand/15 text-brand" },
  deleted: { letter: "D", className: "bg-negative/15 text-negative" },
  renamed: { letter: "R", className: "bg-[#bf5af2]/15 text-[#bf5af2]" },
} as const;

const key = (fileId: string, hunkId: string) => `${fileId}:${hunkId}`;
const split = (path: string) => {
  const i = path.lastIndexOf("/");
  return { dir: i < 0 ? "." : path.slice(0, i), name: path.slice(i + 1) };
};
const counts = (hunks: Array<DiffHunk>) =>
  hunks.reduce(
    (n, h) => {
      for (const l of h.lines) {
        if (l.type === "add") {
          n.add++;
        }
        if (l.type === "remove") {
          n.remove++;
        }
      }
      return n;
    },
    { add: 0, remove: 0 },
  );

function StatusBadge({ status }: { status: FileStatus }) {
  const s = statuses[status];
  const labels = useContext(Labels);
  return (
    <span
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] font-mono text-[0.625rem] font-semibold",
        s.className,
      )}
    >
      <span aria-hidden="true">{s.letter}</span>
      <span className="sr-only">{labels.status[status]}</span>
    </span>
  );
}

function Counts({ hunks }: { hunks: Array<DiffHunk> }) {
  const { add, remove } = counts(hunks);
  return (
    <span dir="ltr" className="shrink-0 font-mono text-[0.6875rem] tabular-nums">
      {add > 0 && <span className="text-positive">+{add}</span>}
      {add > 0 && remove > 0 && " "}
      {remove > 0 && <span className="text-negative">−{remove}</span>}
    </span>
  );
}

function Hunk({
  hunk,
  keep,
  onChange,
}: {
  hunk: DiffHunk;
  keep: boolean;
  onChange: (keep: boolean) => void;
}) {
  const labels = useContext(Labels);
  let oldNo = hunk.oldStart;
  let newNo = hunk.newStart;
  return (
    <Inset
      role="group"
      aria-label={labels.hunk(hunk.newStart)}
      className="overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 py-1.5 ps-3 pe-1.5">
        <span className="font-mono text-[0.6875rem] text-muted-foreground">
          {labels.line(hunk.newStart)}
          {!keep && <span className="ms-2 text-warning">· {labels.reverted}</span>}
        </span>
        <Segmented
          label={labels.keepOrRevert}
          className="h-7 text-xs"
          options={[
            { value: "keep", label: labels.keep },
            { value: "revert", label: labels.revert },
          ]}
          value={keep ? "keep" : "revert"}
          onValueChange={(v) => onChange(v === "keep")}
        />
      </div>
      {/* Code reads left to right in any language. */}
      <div
        dir="ltr"
        className={cn(
          scrolling.x,
          "overflow-y-hidden pb-1.5 font-mono text-xs leading-5 transition-opacity duration-200 ease-out",
          !keep && "opacity-40",
        )}
      >
        <div className="@max-sm:w-max @max-sm:min-w-full">
          {hunk.lines.map((line, i) => {
            const o = line.type !== "add" ? oldNo++ : null;
            const n = line.type !== "remove" ? newNo++ : null;
            return (
              <div
                key={i}
                className={cn(
                  "grid grid-cols-[2.25rem_2.25rem_1rem_minmax(0,1fr)] pr-4 @max-sm:grid-cols-[2.25rem_2.25rem_1rem_auto]",
                  line.type === "add" && "bg-positive/10",
                  line.type === "remove" && "bg-negative/10",
                )}
              >
                <span className="pr-2 text-right text-muted-foreground/70 select-none">
                  {o}
                </span>
                <span className="pr-2 text-right text-muted-foreground/70 select-none">
                  {n}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "select-none",
                    line.type === "add" && "text-positive",
                    line.type === "remove" && "text-negative",
                  )}
                >
                  {line.type === "add" ? "+" : line.type === "remove" ? "−" : " "}
                </span>
                {/* Long lines wrap under the code column, so the numbers act as a hanging indent.
                  On narrow containers they scroll instead, so code never breaks mid-token. */}
                <span className="[overflow-wrap:anywhere] whitespace-pre-wrap @max-sm:[overflow-wrap:normal] @max-sm:whitespace-pre">
                  <span className="sr-only">
                    {line.type === "add"
                      ? labels.added
                      : line.type === "remove"
                        ? labels.removed
                        : ""}
                  </span>
                  {line.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Inset>
  );
}

export function FileChanges({
  data,
  loading = false,
  skeleton,
  ...props
}: FileChangesProps) {
  const scaffoldLabels = useLabels("file-changes", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <FileChangesLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <FileChangesSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <FileChangesLoaded {...props} data={data} />;
}

function FileChangesLoaded({
  data,
  view = "split",
  defaultSelectedId,
  selectedId: controlledId,
  onSelectedChange,
  onHunkChange,
  onApply,
  onDiscard,
  applying = false,
  labels: labelOverrides,
  className,
}: Omit<FileChangesProps, "data" | "loading" | "skeleton"> & {
  data: Array<FileChange>;
}) {
  const labels = useLabels("file-changes", defaultLabels, labelOverrides);
  const [ownId, setOwnId] = useState(defaultSelectedId ?? data[0]?.id);
  const selectedId = controlledId ?? ownId;
  const setSelectedId = (id: string) => {
    setOwnId(id);
    onSelectedChange?.(id);
  };
  const [reverted, setReverted] = useState<Array<string>>([]);
  // Files opened from the keyboard swap in instantly; clicks animate.
  const [keyboard, setKeyboard] = useState(false);
  const [closed, setClosed] = useState<Array<string>>([]);
  const [focusKey, setFocusKey] = useState<string>();
  const [message, setMessage] = useState("");
  const tree = useRef<HTMLUListElement>(null);

  const selected = data.find((f) => f.id === selectedId) ?? data[0];
  const total = data.reduce((n, f) => n + f.hunks.length, 0);
  const kept = total - reverted.length;
  const keptFiles = data.filter((f) =>
    f.hunks.some((h) => !reverted.includes(key(f.id, h.id))),
  );

  const folders = useMemo(() => {
    const map = new Map<string, Array<FileChange>>();
    for (const f of data) {
      map.set(split(f.path).dir, [...(map.get(split(f.path).dir) ?? []), f]);
    }
    return [...map.entries()];
  }, [data]);

  // Visible tree rows in order, for arrow-key navigation.
  const rows = folders.flatMap(([dir, files]) => [
    `dir:${dir}`,
    ...(closed.includes(dir) ? [] : files.map((f) => `file:${f.id}`)),
  ]);
  const active = focusKey && rows.includes(focusKey) ? focusKey : `file:${selected?.id}`;

  const setKeep = (fileId: string, hunkId: string, keep: boolean) => {
    const k = key(fileId, hunkId);
    setReverted((r) => (keep ? r.filter((x) => x !== k) : r.includes(k) ? r : [...r, k]));
    setMessage(keep ? labels.kept : labels.revertedStatus);
    onHunkChange?.(fileId, hunkId, keep);
  };

  const apply = () => {
    const selection: HunkSelection = {};
    for (const f of data) {
      selection[f.id] = f.hunks
        .filter((h) => !reverted.includes(key(f.id, h.id)))
        .map((h) => h.id);
    }
    setMessage(labels.applyingStatus(kept, total));
    onApply(selection);
  };

  const onTreeKey = (e: KeyboardEvent) => {
    const i = rows.indexOf(active);
    const move = (to: number) => {
      const next = rows[Math.max(0, Math.min(rows.length - 1, to))];
      setFocusKey(next);
      tree.current?.querySelector<HTMLElement>(`[data-key="${next}"]`)?.focus();
    };
    const sep = active.indexOf(":");
    const type = active.slice(0, sep);
    const id = active.slice(sep + 1);
    if (e.key === "ArrowDown") {
      move(i + 1);
    } else if (e.key === "ArrowUp") {
      move(i - 1);
    } else if (e.key === "Home") {
      move(0);
    } else if (e.key === "End") {
      move(rows.length - 1);
    } else if (type === "dir" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      // The arrow toward the start side collapses: left in LTR, right in RTL.
      const rtl = !!tree.current && getComputedStyle(tree.current).direction === "rtl";
      const collapse = (e.key === "ArrowLeft") !== rtl;
      setClosed((c) => (collapse ? [...c, id] : c.filter((d) => d !== id)));
    } else if (type === "file" && (e.key === "Enter" || e.key === " ")) {
      setKeyboard(true);
      setSelectedId(id);
    } else {
      return;
    }
    e.preventDefault();
  };

  const fileTree = (
    <ul
      ref={tree}
      role="tree"
      aria-label={labels.files}
      onKeyDown={onTreeKey}
      className="flex flex-col gap-0.5 p-1.5 text-[0.8125rem]"
    >
      {folders.map(([dir, files]) => {
        const open = !closed.includes(dir);
        return (
          <li
            key={dir}
            role="treeitem"
            aria-expanded={open}
            aria-selected={false}
            data-key={`dir:${dir}`}
            tabIndex={active === `dir:${dir}` ? 0 : -1}
            onFocus={(e) => e.target === e.currentTarget && setFocusKey(`dir:${dir}`)}
            className="rounded-xl outline-offset-[-2px]"
          >
            <span
              onClick={() =>
                setClosed((c) => (open ? [...c, dir] : c.filter((d) => d !== dir)))
              }
              className="flex cursor-pointer items-center gap-1.5 rounded-xl px-2 py-1.5 text-muted-foreground hover:bg-tint-soft"
            >
              <CaretRight
                weight="bold"
                aria-hidden="true"
                className={cn(
                  "size-3.5 transition-transform duration-150 ease-out rtl:-scale-x-100",
                  open && "rotate-90 rtl:-rotate-90",
                )}
              />
              <Folder weight="fill" aria-hidden="true" className="size-3.5" />
              <span className="truncate font-mono text-xs">
                {dir === "." ? labels.root : dir}
              </span>
            </span>
            {open && (
              <ul role="group" className="flex flex-col gap-0.5 ps-4">
                {files.map((f) => (
                  <li
                    key={f.id}
                    role="treeitem"
                    aria-selected={f.id === selected?.id}
                    data-key={`file:${f.id}`}
                    tabIndex={active === `file:${f.id}` ? 0 : -1}
                    onFocus={(e) => {
                      e.stopPropagation();
                      setFocusKey(`file:${f.id}`);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setKeyboard(false);
                      setSelectedId(f.id);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 outline-offset-[-2px] transition-colors duration-150",
                      f.id === selected?.id ? "bg-surface-raised" : "hover:bg-tint-soft",
                    )}
                  >
                    <StatusBadge status={f.status} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        f.status === "deleted" && "line-through decoration-foreground/30",
                      )}
                    >
                      {split(f.path).name}
                    </span>
                    <Counts hunks={f.hunks} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );

  const fileTabs = (
    <div
      role="tablist"
      aria-label={labels.files}
      className={cn(scrolling.hiddenX, "flex gap-1 px-1 pb-1.5")}
    >
      {data.map((f) => (
        <Pressable
          key={f.id}
          role="tab"
          aria-selected={f.id === selected?.id}
          onClick={() => {
            setKeyboard(false);
            setSelectedId(f.id);
          }}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem]",
            f.id === selected?.id
              ? "bg-surface-raised"
              : "text-muted-foreground hover:bg-tint-soft",
          )}
        >
          <StatusBadge status={f.status} />
          {split(f.path).name}
          <Counts hunks={f.hunks} />
        </Pressable>
      ))}
    </div>
  );

  const hunks = selected && (
    <Panel className="min-w-0 p-2">
      <p className="flex items-center gap-2 px-2 pt-1 pb-2.5 font-mono text-xs text-muted-foreground">
        <span className="truncate text-foreground">{selected.path}</span>
        {selected.from && <span className="truncate">{labels.from(selected.from)}</span>}
      </p>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={selected.id}
          initial={keyboard ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0, transition: enter }}
          exit={{ opacity: 0, transition: { duration: keyboard ? 0 : 0.12 } }}
          className="flex flex-col gap-2"
        >
          {selected.hunks.map((h) => (
            <Hunk
              key={h.id}
              hunk={h}
              keep={!reverted.includes(key(selected.id, h.id))}
              onChange={(keep) => setKeep(selected.id, h.id, keep)}
            />
          ))}
        </motion.div>
      </AnimatePresence>
    </Panel>
  );

  return (
    <Labels.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <Shell
          aria-label={labels.region}
          className={cn(view === "split" ? "max-w-3xl" : "max-w-xl", className)}
        >
          {data.length === 0 ? (
            <Panel className="px-4 py-10 text-center text-[0.8125rem] text-muted-foreground">
              {labels.empty}
            </Panel>
          ) : view === "split" ? (
            <div className="grid gap-1.5 @2xl:grid-cols-[13rem_minmax(0,1fr)]">
              {fileTree}
              {hunks}
            </div>
          ) : (
            <>
              {fileTabs}
              {hunks}
            </>
          )}
          <div className="flex flex-wrap items-center gap-3 py-1.5 ps-3 pe-0.5 text-[0.8125rem]">
            <p className="me-auto text-muted-foreground">
              {labels.summary(kept, total, keptFiles.length, (value, strong) => (
                <TextMorph
                  className={strong ? "font-mono text-foreground" : undefined}
                  value={value}
                />
              ))}
            </p>
            {onDiscard && (
              <Button variant="quiet" onClick={onDiscard} disabled={applying}>
                {labels.discard}
              </Button>
            )}
            <Button
              variant="primary"
              icon={Check}
              iconWeight="bold"
              loading={applying}
              onClick={apply}
              disabled={kept === 0}
              className="px-4"
            >
              {applying ? labels.applying : labels.apply}
            </Button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {message}
          </p>
        </Shell>
      </MotionConfig>
    </Labels.Provider>
  );
}

/* Deterministic widths, so the skeleton is stable across renders and locales. */
const nameWidths = ["w-24", "w-28", "w-20", "w-32", "w-16", "w-24"];
const tabWidths = ["w-28", "w-36", "w-24", "w-32", "w-28", "w-24"];
const lineWidths = ["w-11/12", "w-3/5", "w-4/5", "w-2/3", "w-1/2", "w-3/4"];

function FileChangesSkeleton({
  data,
  view = "split",
  onDiscard,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<FileChangesProps, "loading">) {
  const labels = useLabels("file-changes", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.length ?? 4;

  return (
    <Shell
      aria-label={labels.region}
      className={cn(view === "split" ? "max-w-3xl" : "max-w-xl", className)}
    >
      <SkeletonGroup label={labels.loading}>
        {view === "split" ? (
          <div className="grid gap-1.5 @2xl:grid-cols-[13rem_minmax(0,1fr)]">
            <FileTreeSkeleton count={count} />
            <HunksSkeleton />
          </div>
        ) : (
          <>
            <FileTabsSkeleton count={count} />
            <HunksSkeleton />
          </>
        )}
        {/* Footer shape: the summary line and inert buttons — nothing to apply yet. */}
        <div className="flex flex-wrap items-center gap-3 py-1.5 ps-3 pe-0.5">
          <Skeleton className="me-auto h-3.5 w-52" />
          {onDiscard && <Skeleton className="h-8 w-24 rounded-full" />}
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      </SkeletonGroup>
    </Shell>
  );
}

/** The split view's folder tree: a folder row or two, each with its file rows. */
function FileTreeSkeleton({ count }: { count: number }) {
  const first = count > 3 ? Math.ceil(count / 2) : count;
  const groups = [first, count - first].filter((n) => n > 0);
  return (
    <div className="flex flex-col gap-0.5 p-1.5">
      {groups.map((files, group) => (
        <div key={group}>
          <div className="flex items-center gap-1.5 px-2 py-1.5">
            <Skeleton className="size-3.5 shrink-0 rounded-md" />
            <Skeleton className={cn("h-3", group === 0 ? "w-24" : "w-16")} />
          </div>
          <div className="flex flex-col gap-0.5 ps-4">
            {Array.from({ length: files }, (_, i) => (
              <div key={i} className="flex items-center gap-2 px-2 py-1.5">
                <Skeleton className="size-4 shrink-0 rounded-[5px]" />
                <Skeleton
                  className={cn("h-3", nameWidths[(group * 3 + i) % nameWidths.length])}
                />
                <span className="flex-1" />
                <Skeleton className="h-2.5 w-7" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The stacked view's file tabs. */
function FileTabsSkeleton({ count }: { count: number }) {
  return (
    <div className="flex gap-1 overflow-hidden px-1 pb-1.5">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton
          key={i}
          className={cn("h-8 shrink-0 rounded-full", tabWidths[i % tabWidths.length])}
        />
      ))}
    </div>
  );
}

/** The open file: its path header and two representative hunks of diff lines. */
function HunksSkeleton() {
  return (
    <Panel className="min-w-0 p-2">
      <p className="flex items-center gap-2 px-2 pt-1 pb-2.5">
        <Skeleton className="h-3.5 w-52" />
      </p>
      <div className="flex flex-col gap-2">
        <HunkSkeleton lines={5} seed={0} />
        <HunkSkeleton lines={4} seed={3} />
      </div>
    </Panel>
  );
}

function HunkSkeleton({ lines, seed }: { lines: number; seed: number }) {
  return (
    <Inset className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 py-1.5 ps-3 pe-1.5">
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-7 w-32 rounded-full" />
      </div>
      {/* Same grid and line height as a real diff, so rows don't shift when it lands. */}
      <div dir="ltr" className="pb-1.5">
        {Array.from({ length: lines }, (_, i) => (
          <div
            key={i}
            className="grid h-5 grid-cols-[2.25rem_2.25rem_1rem_minmax(0,1fr)] items-center pr-4"
          >
            <Skeleton
              className={cn(
                "col-start-4 h-2.5",
                lineWidths[(seed + i) % lineWidths.length],
              )}
              style={{ animationDelay: `${((seed + i) % 4) * 120}ms` }}
            />
          </div>
        ))}
      </div>
    </Inset>
  );
}
