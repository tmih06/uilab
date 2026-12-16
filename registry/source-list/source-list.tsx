// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { Pressable } from "@/components/ui/action-button";
import { useLabels } from "@/components/ui/i18n";
import { ArrowUpRight, BookOpenText } from "@phosphor-icons/react";
import { Fragment, createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Tag } from "@/components/ui/status-pill";
import {
  IconTile,
  Panel,
  Shell,
  ShellHeader,
  shellHeader,
} from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { cn } from "@/lib/utils";

export type Source = {
  id: string;
  title: string;
  url: string;
  snippet?: string;
  /** Display date, e.g. "Mar 2026". */
  date?: string;
};

export type SourceListData = {
  sources: Array<Source>;
  /**
   * Answer text with citation markers like `[1]` or `[1,3]` (1-based, in
   * `sources` order). Used by the footnotes variant.
   */
  text?: string;
  /** Claims in the answer and the sources behind each, for the panel variant. */
  claims?: Array<{ id: string; text: string; sourceIds: Array<string> }>;
};

export type SourceListSkeletonOptions = {
  /** Number of source placeholders before the real cardinality is known. */
  count?: number;
};

export type SourceListProps = {
  /** Pass null while the answer and its sources are loading. */
  data: SourceListData | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: SourceListSkeletonOptions;
  variant?: "footnotes" | "panel";
  onOpen?: (source: Source) => void;
  /** UI strings, for translating. */
  labels?: Partial<SourceListLabels>;
  className?: string;
};

export type SourceListLabels = {
  /** Screen-reader announcement while the sources are loading. */
  loading: string;
  sources: string;
  /** Screen-reader name of a citation marker. */
  source: (n: number, title: string) => string;
  /** Panel title. */
  count: (sources: number) => string;
  /** Panel subtitle. */
  summary: (sites: number, claims: number) => string;
  /** Read before the claims a source backs. */
  supports: string;
  opensInNewTab: string;
};

const defaultLabels: SourceListLabels = {
  loading: "Loading sources",
  sources: "Sources",
  source: (n, title) => `Source ${n}: ${title}`,
  count: (sources) => `${sources} sources`,
  summary: (sites, claims) =>
    `${sites} site${sites === 1 ? "" : "s"} · ${claims} claim${claims === 1 ? "" : "s"} cited`,
  supports: "Supports:",
  opensInNewTab: "Opens in a new tab",
};

const Labels = createContext(defaultLabels);

export const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function Favicon({ url, className }: { url: string; className?: string }) {
  const domain = domainOf(url);
  // A letter tile tinted from the domain keeps sources apart without loading favicons.
  let hue = 0;
  for (let i = 0; i < domain.length; i++) {
    hue = (hue * 31 + domain.charCodeAt(i)) % 360;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-md text-[0.625rem] font-semibold text-white uppercase",
        className,
      )}
      style={{ background: `oklch(0.62 0.12 ${hue})` }}
    >
      {domain[0]}
    </span>
  );
}

function Preview({ source, index }: { source: Source; index: number }) {
  return (
    <span className="flex w-60 flex-col gap-1 py-0.5 text-start">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Favicon url={source.url} className="size-4 text-[0.5625rem]" />
        <span className="truncate">{domainOf(source.url)}</span>
        {source.date && <span className="ms-auto shrink-0">{source.date}</span>}
      </span>
      <span className="font-medium text-foreground">
        {index + 1}. {source.title}
      </span>
      {source.snippet && (
        <span className="line-clamp-3 text-muted-foreground">{source.snippet}</span>
      )}
    </span>
  );
}

function Footnotes({
  data,
  onOpen,
}: {
  data: SourceListData;
  onOpen?: (s: Source) => void;
}) {
  const { sources, text = "" } = data;
  const labels = useContext(Labels);
  const [flash, setFlash] = useState<number | null>(null);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const jump = (n: number) => {
    refs.current[n]?.focus({ preventScroll: false });
    setFlash(n);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlash(null), 1200);
  };

  const parts = text.split(/(\[\d+(?:,\s*\d+)*\])/g);

  return (
    <div className="@container flex flex-col gap-4">
      <p className="text-[0.9375rem] leading-7">
        {parts.map((part, i) => {
          const match = part.match(/^\[(.+)\]$/);
          if (!match) {
            return <Fragment key={i}>{part}</Fragment>;
          }
          const numbers = match[1].split(",").map((n) => Number(n.trim()) - 1);
          return (
            <span key={i} className="mx-0.5 inline-flex gap-0.5 align-[0.1em]">
              {numbers.map((n) =>
                sources[n] ? (
                  <Tooltip
                    key={n}
                    side="bottom"
                    content={<Preview source={sources[n]} index={n} />}
                  >
                    <Pressable
                      onClick={() => jump(n)}
                      aria-label={labels.source(n + 1, sources[n].title)}
                      className="h-6 min-w-6 rounded-md bg-brand/15 px-1 font-mono text-[0.6875rem] leading-6 font-medium text-brand hover:bg-brand/25 active:scale-[0.95]"
                    >
                      {n + 1}
                    </Pressable>
                  </Tooltip>
                ) : null,
              )}
            </span>
          );
        })}
      </p>
      <ol aria-label={labels.sources} className="flex flex-col gap-0.5">
        {sources.map((s, n) => (
          <li key={s.id}>
            <a
              ref={(el) => {
                refs.current[n] = el;
              }}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              onClick={() => onOpen?.(s)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[0.8125rem] transition-colors duration-200 hover:bg-tint-soft",
                flash === n && "bg-brand/10",
              )}
            >
              <span className="w-4 text-end font-mono text-xs text-muted-foreground">
                {n + 1}
              </span>
              <Favicon url={s.url} />
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              <span className="hidden shrink-0 text-xs text-muted-foreground @sm:inline">
                {domainOf(s.url)}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SourcePanel({
  data,
  onOpen,
}: {
  data: SourceListData;
  onOpen?: (s: Source) => void;
}) {
  const { sources, claims = [] } = data;
  const sourceIndexes = new Map(sources.map((source, index) => [source.id, index]));
  const citedBySource = new Map<string, Array<(typeof claims)[number]>>();
  for (const claim of claims) {
    for (const sourceId of claim.sourceIds) {
      const cited = citedBySource.get(sourceId) ?? [];
      cited.push(claim);
      citedBySource.set(sourceId, cited);
    }
  }
  const groups = Object.entries(
    sources.reduce<Record<string, Array<Source>>>((acc, source) => {
      (acc[domainOf(source.url)] ??= []).push(source);
      return acc;
    }, {}),
  ).sort((a, b) => b[1].length - a[1].length);
  const domains = groups.length;
  const labels = useContext(Labels);

  return (
    <Shell aria-label={labels.sources}>
      <ShellHeader
        icon={BookOpenText}
        title={labels.count(sources.length)}
        subtitle={labels.summary(domains, claims.length)}
      />
      <Panel className="flex flex-col gap-3 p-1.5">
        {groups.map(([domain, items], g) => (
          <section
            key={domain}
            aria-label={domain}
            style={{ transitionDelay: `${g * 40}ms` }}
            className="transition-[opacity,translate] duration-200 ease-ui-out motion-reduce:delay-0 starting:translate-y-1.5 starting:opacity-0 motion-reduce:starting:translate-y-0"
          >
            <h4 className="flex items-center gap-2 px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">
              <Favicon url={items[0].url} className="size-4 text-[0.5625rem]" />
              {domain}
              <span className="font-mono">· {items.length}</span>
            </h4>
            <ul className="flex flex-col">
              {items.map((s) => {
                const n = sourceIndexes.get(s.id) ?? 0;
                const cited = citedBySource.get(s.id) ?? [];
                return (
                  <li key={s.id}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => onOpen?.(s)}
                      className="group flex gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-tint-faint"
                    >
                      <span className="w-4 pt-0.5 text-end font-mono text-xs text-muted-foreground">
                        {n + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {s.title}
                          </span>
                          {s.date && (
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {s.date}
                            </span>
                          )}
                        </span>
                        {s.snippet && (
                          <span className="mt-0.5 line-clamp-2 block text-[0.8125rem] text-muted-foreground">
                            {s.snippet}
                          </span>
                        )}
                        {cited.length > 0 && (
                          <span className="mt-2 flex flex-wrap gap-1">
                            <span className="sr-only">{labels.supports}</span>
                            {cited.map((c) => (
                              <Tag key={c.id} className="max-w-full truncate font-sans">
                                {c.text}
                              </Tag>
                            ))}
                          </span>
                        )}
                      </span>
                      <ArrowUpRight
                        weight="bold"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-[translate,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                        aria-label={labels.opensInNewTab}
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </Panel>
    </Shell>
  );
}

export function SourceList({
  data,
  loading = false,
  skeleton,
  ...props
}: SourceListProps) {
  const scaffoldLabels = useLabels("source-list", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <SourceListLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <SourceListSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <SourceListLoaded {...props} data={data} />;
}

function SourceListLoaded({
  data,
  variant = "footnotes",
  onOpen,
  labels,
  className,
}: Omit<SourceListProps, "data" | "loading" | "skeleton"> & {
  data: SourceListData;
}) {
  return (
    <Labels.Provider value={useLabels("source-list", defaultLabels, labels)}>
      <div className={cn("w-full max-w-xl", className)}>
        {variant === "panel" ? (
          <SourcePanel data={data} onOpen={onOpen} />
        ) : (
          <Footnotes data={data} onOpen={onOpen} />
        )}
      </div>
    </Labels.Provider>
  );
}

const answerLineWidths = ["w-full", "w-11/12", "w-4/5"];
const footnoteTitleWidths = ["w-3/5", "w-1/2", "w-2/3", "w-2/5"];
const panelTitleWidths = ["w-2/5", "w-1/2", "w-3/5", "w-1/3"];

function FootnoteSourceSkeleton({ index }: { index: number }) {
  return (
    <div className="flex h-8 items-center gap-2.5 rounded-xl px-2">
      <Skeleton className="h-2.5 w-3" />
      <Skeleton className="size-5 shrink-0 rounded-md" />
      <Skeleton
        className={cn("h-3", footnoteTitleWidths[index % footnoteTitleWidths.length])}
      />
      <Skeleton className="ms-auto hidden h-2.5 w-16 @sm:block" />
    </div>
  );
}

function FootnotesSkeleton({
  count,
  hasText,
  label,
}: {
  count: number;
  hasText: boolean;
  label: string;
}) {
  return (
    <div className="@container flex flex-col gap-4">
      <SkeletonGroup label={label} className="flex flex-col gap-4">
        {hasText && (
          <div className="flex flex-col">
            {answerLineWidths.map((width) => (
              <div key={width} className="flex h-7 items-center">
                <Skeleton className={cn("h-3.5", width)} />
              </div>
            ))}
            <div className="flex h-7 items-center gap-1.5">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-[1.15rem] w-[1.15rem] rounded-md" />
              <Skeleton className="h-[1.15rem] w-[1.15rem] rounded-md" />
            </div>
          </div>
        )}
        <div className="flex flex-col gap-0.5">
          {Array.from({ length: count }, (_, i) => (
            <FootnoteSourceSkeleton key={i} index={i} />
          ))}
        </div>
      </SkeletonGroup>
    </div>
  );
}

function PanelSourceSkeleton({ index }: { index: number }) {
  return (
    <div className="flex gap-3 rounded-xl px-2.5 py-2.5">
      <Skeleton className="mt-0.5 h-3 w-3 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Skeleton
            className={cn("h-3.5", panelTitleWidths[index % panelTitleWidths.length])}
          />
          <Skeleton className="ms-auto h-2.5 w-12 shrink-0" />
        </div>
        <Skeleton className="mt-1.5 h-2.5 w-11/12" />
        <Skeleton className="mt-1 h-2.5 w-3/5" />
      </div>
      <Skeleton className="mt-0.5 size-4 shrink-0 rounded-full" />
    </div>
  );
}

function SourcePanelGroupSkeleton({ start, count }: { start: number; count: number }) {
  return (
    <section>
      <div className="flex items-center gap-2 px-2.5 pt-1.5 pb-1">
        <Skeleton className="size-4 shrink-0 rounded-md" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="flex flex-col">
        {Array.from({ length: count }, (_, i) => (
          <PanelSourceSkeleton key={i} index={start + i} />
        ))}
      </div>
    </section>
  );
}

function SourcePanelSkeleton({
  count,
  label,
  name,
}: {
  count: number;
  label: string;
  name: string;
}) {
  const firstCount = Math.ceil(count / 2);
  const secondCount = count - firstCount;

  return (
    <Shell aria-label={name}>
      {/* Same spacing as ShellHeader, with placeholders where the counts will be. */}
      <div className={shellHeader}>
        <IconTile icon={BookOpenText} />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-1 h-3 w-44" />
        </div>
      </div>
      <SkeletonGroup label={label}>
        <Panel className="flex flex-col gap-3 p-1.5">
          {firstCount > 0 && <SourcePanelGroupSkeleton start={0} count={firstCount} />}
          {secondCount > 0 && (
            <SourcePanelGroupSkeleton start={firstCount} count={secondCount} />
          )}
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}

function SourceListSkeleton({
  data,
  variant = "footnotes",
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<SourceListProps, "loading">) {
  const labels = useLabels("source-list", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.sources.length ?? 4;

  return (
    <div className={cn("w-full max-w-xl", className)}>
      {variant === "panel" ? (
        <SourcePanelSkeleton count={count} label={labels.loading} name={labels.sources} />
      ) : (
        <FootnotesSkeleton
          count={count}
          hasText={data ? data.text !== undefined : true}
          label={labels.loading}
        />
      )}
    </div>
  );
}
