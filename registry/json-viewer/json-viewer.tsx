// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowsInSimple,
  ArrowsOutSimple,
  BracketsCurly,
  CaretRight,
  Check,
  Copy,
} from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconButton, Pressable } from "@/components/ui/action-button";
import { CodeBlock } from "@/components/ui/code-block";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonLine,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { SearchField } from "@/components/ui/text-field";
import { isKeyOf } from "@/lib/component-utils";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | Array<JsonValue>
  | { [key: string]: JsonValue };

export type JsonViewerSkeletonOptions = {
  /** Number of tree line placeholders before the real cardinality is known. */
  count?: number;
};

export type JsonViewerProps = {
  /**
   * Pass null while the tool result is loading. A top-level JSON `null` is
   * valid output, but it now means "not loaded" — wrap it, e.g. `{ value: null }`.
   */
  data: JsonValue | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: JsonViewerSkeletonOptions;
  title?: string;
  view?: "tree" | "raw";
  /** Levels expanded on first render. */
  defaultDepth?: number;
  onCopy?: (kind: "path" | "value", text: string) => void;
  /** UI strings, for translating the viewer. JSON itself always reads left to right. */
  labels?: Partial<JsonViewerLabels>;
  className?: string;
};

export type JsonViewerLabels = {
  /** Screen-reader announcement while the viewer is loading. */
  loading: string;
  summary: (values: number, branches: number) => string;
  copyJson: string;
  copied: string;
  expandAll: string;
  collapseAll: string;
  search: string;
  clearSearch: string;
  copyPath: (path: string) => string;
  copyValue: (path: string) => string;
  pathCopied: string;
  noMatch: (query: string) => string;
  matches: (count: number) => string;
  hint: string;
  /** Screen-reader status after copying. */
  copiedPathStatus: (path: string) => string;
  valueCopied: string;
};

const defaultLabels: JsonViewerLabels = {
  loading: "Loading JSON",
  summary: (values, branches) => `${values} values · ${branches} objects and arrays`,
  copyJson: "Copy JSON",
  copied: "Copied",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  search: "Search keys and values",
  clearSearch: "Clear search",
  copyPath: (path) => `Copy path ${path}`,
  copyValue: (path) => `Copy value of ${path}`,
  pathCopied: "Path copied",
  noMatch: (query) => `Nothing matches “${query}”.`,
  matches: (count) => `${count} match${count === 1 ? "" : "es"}`,
  hint: "Click a key to copy its path · ↑↓ to move, → ← to open and close",
  copiedPathStatus: (path) => `Copied ${path}`,
  valueCopied: "Value copied",
};

type Node = {
  path: string;
  key: string | number | null;
  value: JsonValue;
  depth: number;
  parent: string | null;
};
const isBranch = (v: JsonValue): v is Array<JsonValue> | { [k: string]: JsonValue } =>
  v !== null && typeof v === "object";

const childPath = (parent: string, key: string | number) =>
  typeof key === "number"
    ? `${parent}[${key}]`
    : /^[A-Za-z_$][\w$]*$/.test(key)
      ? `${parent}.${key}`
      : `${parent}[${JSON.stringify(key)}]`;

function walk(
  value: JsonValue,
  path = "$",
  key: Node["key"] = null,
  depth = 0,
  parent: string | null = null,
): Array<Node> {
  const node: Node = { path, key, value, depth, parent };
  if (!isBranch(value)) {
    return [node];
  }
  const entries: Array<[string | number, JsonValue]> = Array.isArray(value)
    ? value.map((v, i) => [i, v])
    : Object.entries(value);
  return [
    node,
    ...entries.flatMap(([k, v]) => walk(v, childPath(path, k), k, depth + 1, path)),
  ];
}

const valueClass = (v: JsonValue) =>
  typeof v === "string"
    ? "text-[#1a7f37] dark:text-[#7ee787]"
    : typeof v === "number"
      ? "text-[#b45309] dark:text-[#ffb757]"
      : typeof v === "boolean"
        ? "text-[#a626a4] dark:text-[#ff7ab2]"
        : "text-muted-foreground";

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) {
    return <>{text}</>;
  }
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-warning/30 text-inherit">
        {text.slice(i, i + query.length)}
      </mark>
      {text.slice(i + query.length)}
    </>
  );
}

export function JsonViewer({
  data,
  loading = false,
  skeleton,
  ...props
}: JsonViewerProps) {
  const scaffoldLabels = useLabels("json-viewer", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <JsonViewerLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <JsonViewerSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <JsonViewerLoaded {...props} data={data} />;
}

function JsonViewerLoaded({
  data,
  title = "Output",
  view = "tree",
  defaultDepth = 1,
  onCopy,
  labels: labelOverrides,
  className,
}: Omit<JsonViewerProps, "data" | "loading" | "skeleton"> & { data: JsonValue }) {
  const labels = useLabels("json-viewer", defaultLabels, labelOverrides);
  const nodes = useMemo(() => walk(data), [data]);
  const byPath = useMemo(() => new Map(nodes.map((n) => [n.path, n])), [nodes]);
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set(
        nodes
          .filter((n) => isBranch(n.value) && n.depth < defaultDepth)
          .map((n) => n.path),
      ),
  );
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState("$");
  const [copied, setCopied] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLDivElement>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const matches = useMemo(() => {
    if (!query) {
      return new Set<string>();
    }
    const q = query.toLowerCase();
    return new Set(
      nodes
        .filter(
          (n) =>
            String(n.key ?? "")
              .toLowerCase()
              .includes(q) ||
            (!isBranch(n.value) && String(n.value).toLowerCase().includes(q)),
        )
        .map((n) => n.path),
    );
  }, [nodes, query]);

  // While searching, every ancestor of a match is open.
  const open = useMemo(() => {
    if (!query) {
      return expanded;
    }
    const next = new Set(expanded);
    for (const path of matches) {
      let p = byPath.get(path)?.parent;
      while (p) {
        next.add(p);
        p = byPath.get(p)?.parent ?? null;
      }
    }
    return next;
  }, [expanded, matches, query, byPath]);

  const visible = nodes.filter((n) => {
    let p = n.parent;
    while (p) {
      if (!open.has(p)) {
        return false;
      }
      p = byPath.get(p)?.parent ?? null;
    }
    return true;
  });

  const toggle = (path: string, force?: boolean) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (force ?? !next.has(path)) {
        next.add(path);
      } else {
        next.delete(path);
      }
      return next;
    });

  const copy = async (kind: "path" | "value", text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard access can be denied; the copy affordance still confirms.
    }
    onCopy?.(kind, text);
    setCopied(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 1400);
  };

  const move = (path: string) => {
    setFocused(path);
    rows.current.get(path)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, n: Node) => {
    const i = visible.findIndex((v) => v.path === n.path);
    const branch = isBranch(n.value);
    const keys = {
      ArrowDown: () => {
        if (visible[i + 1]) {
          move(visible[i + 1].path);
        }
      },
      ArrowUp: () => {
        if (visible[i - 1]) {
          move(visible[i - 1].path);
        }
      },
      Home: () => move(visible[0].path),
      End: () => {
        const last = visible.at(-1);
        if (last) {
          move(last.path);
        }
      },
      ArrowRight: () => {
        if (!branch) {
          return;
        }
        if (open.has(n.path)) {
          if (visible[i + 1]) {
            move(visible[i + 1].path);
          }
        } else {
          toggle(n.path, true);
        }
      },
      ArrowLeft: () => {
        if (branch && open.has(n.path)) {
          toggle(n.path, false);
        } else if (n.parent) {
          move(n.parent);
        }
      },
      Enter: () => {
        if (branch) {
          toggle(n.path);
        } else {
          void copy("value", JSON.stringify(n.value), n.path);
        }
      },
    } satisfies Record<string, () => void>;
    if (isKeyOf(e.key, keys)) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  const branches = nodes.filter((n) => isBranch(n.value));
  const leaves = nodes.length - branches.length;

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-xl", className)} aria-label={title}>
        <ShellHeader
          icon={BracketsCurly}
          title={title}
          subtitle={labels.summary(leaves, branches.length)}
          aside={
            view === "raw" ? (
              <IconButton
                icon={copied === "$raw" ? Check : Copy}
                iconWeight={copied === "$raw" ? "bold" : "fill"}
                label={copied === "$raw" ? labels.copied : labels.copyJson}
                onClick={() => void copy("value", JSON.stringify(data, null, 2), "$raw")}
              />
            ) : (
              <>
                <IconButton
                  icon={ArrowsOutSimple}
                  iconWeight="bold"
                  label={labels.expandAll}
                  onClick={() => setExpanded(new Set(branches.map((n) => n.path)))}
                />
                <IconButton
                  icon={ArrowsInSimple}
                  iconWeight="bold"
                  label={labels.collapseAll}
                  onClick={() => setExpanded(new Set(["$"]))}
                />
              </>
            )
          }
        />
        {view === "raw" ? (
          <CodeBlock
            bare
            data={{ code: JSON.stringify(data, null, 2), language: "json" }}
            collapseAfter={18}
          />
        ) : (
          <>
            <div className="px-1.5 pb-2">
              <SearchField
                aria-label={labels.search}
                placeholder={labels.search}
                labels={{ clear: labels.clearSearch }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
              />
            </div>
            <Panel
              role="tree"
              aria-label={title}
              className={cn(
                scrolling.y,
                "max-h-96 overflow-x-hidden py-2 font-mono text-[0.8125rem] leading-6",
              )}
            >
              {visible.map((n) => {
                const branch = isBranch(n.value);
                const isOpen = open.has(n.path);
                const count = isBranch(n.value)
                  ? Array.isArray(n.value)
                    ? n.value.length
                    : Object.keys(n.value).length
                  : 0;
                const label = n.key === null ? title : String(n.key);
                const valueText = branch
                  ? Array.isArray(n.value)
                    ? `[${count}]`
                    : `{${count}}`
                  : JSON.stringify(n.value);
                return (
                  <div
                    key={n.path}
                    ref={(el) => {
                      if (el) {
                        rows.current.set(n.path, el);
                      } else {
                        rows.current.delete(n.path);
                      }
                    }}
                    role="treeitem"
                    // JSON paths, keys and values read left to right in any language.
                    dir="ltr"
                    aria-level={n.depth + 1}
                    aria-expanded={branch ? isOpen : undefined}
                    aria-selected={focused === n.path}
                    tabIndex={focused === n.path ? 0 : -1}
                    onFocus={() => setFocused(n.path)}
                    onKeyDown={(e) => onKeyDown(e, n)}
                    onClick={() => branch && toggle(n.path)}
                    className={cn(
                      "group flex items-center gap-1 pr-2 outline-none hover:bg-tint-faint focus-visible:bg-tint",
                      matches.has(n.path) && "bg-warning/[0.08]",
                    )}
                    style={{ paddingLeft: `${0.75 + n.depth * 1.1}rem` }}
                  >
                    <CaretRight
                      weight="bold"
                      aria-hidden="true"
                      className={cn(
                        "size-3 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none",
                        isOpen && "rotate-90",
                        !branch && "invisible",
                      )}
                    />
                    <Pressable
                      press={false}
                      tabIndex={-1}
                      title={labels.copyPath(n.path)}
                      onClick={(e) => {
                        e.stopPropagation();
                        void copy("path", n.path, `p:${n.path}`);
                      }}
                      className="max-w-[45%] shrink-0 truncate rounded px-0.5 text-[#0550ae] hover:bg-tint dark:text-[#79c0ff]"
                    >
                      <Highlight text={label} query={query} />
                    </Pressable>
                    <span className="text-muted-foreground">:</span>
                    <span
                      className={cn(
                        "min-w-0 truncate",
                        branch ? "text-muted-foreground" : valueClass(n.value),
                      )}
                    >
                      {branch ? valueText : <Highlight text={valueText} query={query} />}
                    </span>
                    {(copied === n.path || copied === `p:${n.path}`) && (
                      <span className="ms-1 inline-flex items-center gap-1 font-sans text-xs text-positive">
                        <Check weight="bold" className="size-3" aria-hidden="true" />
                        {copied.startsWith("p:") ? labels.pathCopied : labels.copied}
                      </span>
                    )}
                    <span className="flex-1" />
                    {!branch && (
                      <IconButton
                        icon={Copy}
                        label={labels.copyValue(n.path)}
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          void copy("value", valueText, n.path);
                        }}
                        className="pointer-events-none size-6 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-visible:pointer-events-auto group-focus-visible:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                      />
                    )}
                  </div>
                );
              })}
              {query && matches.size === 0 && (
                <p className="px-4 py-2 font-sans text-muted-foreground">
                  {labels.noMatch(query)}
                </p>
              )}
            </Panel>
            <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">
              {query ? labels.matches(matches.size) : labels.hint}
            </p>
          </>
        )}
        <p role="status" aria-live="polite" className="sr-only">
          {copied
            ? copied.startsWith("p:")
              ? labels.copiedPathStatus(copied.slice(2))
              : labels.valueCopied
            : ""}
        </p>
      </Shell>
    </MotionConfig>
  );
}

/** Skeleton line for spots where a `<div>` would be invalid HTML, like inside the header's `<p>`. */
// Deterministic nesting and widths — branches open and close like real JSON,
// but every line is blank, so there is nothing to mistake for a copyable value.
const depths = [0, 1, 2, 2, 1, 2, 3, 1];
const keyWidths = ["w-20", "w-14", "w-24", "w-16"];
const valueWidths = ["w-10", "w-16", "w-8", "w-14"];

function JsonViewerSkeleton({
  data,
  title = "Output",
  view = "tree",
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<JsonViewerProps, "loading">) {
  const labels = useLabels("json-viewer", defaultLabels, labelOverrides);
  // Refetching with stale data sizes the placeholder tree from the stale node
  // count, capped at what the scrollable panel shows.
  const count =
    skeleton?.count ??
    (data !== null && data !== undefined ? Math.min(walk(data).length, 12) : 9);

  const aside =
    view === "raw" ? (
      <Skeleton className="size-8 rounded-full" />
    ) : (
      <>
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
      </>
    );

  return (
    <Shell className={cn("max-w-xl", className)} aria-label={title}>
      <ShellHeader
        icon={BracketsCurly}
        title={title}
        subtitle={<SkeletonLine className="h-3 w-32" />}
        aside={aside}
      />
      {view === "raw" ? (
        <SkeletonGroup label={labels.loading}>
          <Panel className="overflow-hidden py-3 font-mono text-[0.8125rem] leading-6">
            {Array.from({ length: count }, (_, i) => {
              const depth = depths[i % depths.length];
              return (
                <div key={i} dir="ltr" className="flex h-6 items-center pr-4">
                  <span aria-hidden="true" className="w-10 shrink-0" />
                  <Skeleton
                    className={cn("h-3", keyWidths[i % keyWidths.length])}
                    style={{ marginLeft: `${depth}rem` }}
                  />
                </div>
              );
            })}
          </Panel>
        </SkeletonGroup>
      ) : (
        <>
          <div className="px-1.5 pb-2">
            <Skeleton className="h-9 w-full rounded-full" />
          </div>
          <SkeletonGroup label={labels.loading}>
            <Panel
              className={cn(
                scrolling.y,
                "max-h-96 overflow-x-hidden py-2 font-mono text-[0.8125rem] leading-6",
              )}
            >
              {Array.from({ length: count }, (_, i) => {
                const depth = depths[i % depths.length];
                return (
                  <div
                    key={i}
                    dir="ltr"
                    className="flex h-6 items-center gap-1 pr-2"
                    style={{ paddingLeft: `${0.75 + depth * 1.1}rem` }}
                  >
                    <Skeleton className="size-3 shrink-0 rounded-sm" />
                    <Skeleton className={cn("h-3", keyWidths[i % keyWidths.length])} />
                    <Skeleton
                      className={cn("h-3", valueWidths[i % valueWidths.length])}
                    />
                  </div>
                );
              })}
            </Panel>
          </SkeletonGroup>
          <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">{labels.hint}</p>
        </>
      )}
    </Shell>
  );
}
