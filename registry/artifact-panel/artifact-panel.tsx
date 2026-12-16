// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { listRowClasses } from "@/components/ui/list-row";
import { useLabels } from "@/components/ui/i18n";
import {
  ArrowSquareOut,
  CaretLeft,
  CaretRight,
  Check,
  ClockCounterClockwise,
  Copy,
  DownloadSimple,
  FileCode,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useRef, useState } from "react";
import { Button, IconButton, Pressable } from "@/components/ui/action-button";
import { TextMorph } from "@/components/ui/text-morph";
import { Segmented } from "@/components/ui/segmented-control";
import { StatusPill, Tag } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { EASE_OUT, exit, instant } from "@/lib/motion-tokens";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type ArtifactVersion = {
  id: string;
  /** Short name, e.g. "v3". */
  label: string;
  createdAt: string;
  /** What changed in this version. */
  note: string;
  preview: React.ReactNode;
  source: string;
  /** File name for downloads, e.g. "hero.tsx". */
  filename?: string;
};

export type ArtifactTab = "preview" | "source";

export type ArtifactPanelSkeletonOptions = {
  /** Number of version placeholders before the real cardinality is known. */
  count?: number;
};

export type ArtifactPanelProps = {
  /** Pass null while the artifact is loading. */
  data: { title: string; kind: string; versions: Array<ArtifactVersion> } | null;
  /** Force the skeleton while refetching, even when stale artifact data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: ArtifactPanelSkeletonOptions;
  icon?: Icon;
  /** `preview` is the canvas; `versions` adds the history list. */
  view?: "preview" | "versions";
  versionId?: string;
  onVersionChange?: (version: ArtifactVersion) => void;
  tab?: ArtifactTab;
  onTabChange?: (tab: ArtifactTab) => void;
  onRestore?: (version: ArtifactVersion) => void;
  onCopy?: (source: string) => void;
  /** Defaults to downloading `source` as `filename`. */
  onDownload?: (version: ArtifactVersion) => void;
  onOpen?: (version: ArtifactVersion) => void;
  /** UI strings, for translating the panel. */
  labels?: Partial<ArtifactPanelLabels>;
  className?: string;
};

export type ArtifactPanelLabels = {
  /** Screen-reader announcement while the artifact is loading. */
  loading: string;
  /** Shown when the artifact loaded without any versions. */
  empty: string;
  version: string;
  previousVersion: string;
  nextVersion: string;
  /** Between the version label and the total, as in "v2 of 3". */
  of: string;
  view: string;
  preview: string;
  source: string;
  copySource: string;
  copied: string;
  download: string;
  open: string;
  versions: string;
  current: string;
  /** Shown under an older version. */
  viewing: (label: string, current: string) => string;
  restore: string;
  sourceCopied: string;
  /** Screen-reader status after moving between versions or tabs. */
  status: (label: string, tab: ArtifactTab) => string;
};

const defaultLabels: ArtifactPanelLabels = {
  loading: "Loading artifact",
  empty: "No versions yet",
  version: "Version",
  previousVersion: "Previous version",
  nextVersion: "Next version",
  of: "of",
  view: "View",
  preview: "Preview",
  source: "Source",
  copySource: "Copy source",
  copied: "Copied",
  download: "Download",
  open: "Open in new tab",
  versions: "Versions",
  current: "Current",
  viewing: (label, current) => `Viewing ${label} · current is ${current}`,
  restore: "Restore this version",
  sourceCopied: "Source copied",
  status: (label, tab) => `${label}, ${tab}`,
};

function ArtifactPanelEmpty({
  data,
  icon = FileCode,
  labels: labelOverrides,
  className,
}: Omit<ArtifactPanelProps, "data" | "loading" | "skeleton"> & {
  data: { title: string; kind: string; versions: Array<ArtifactVersion> };
}) {
  const labels = useLabels("artifact-panel", defaultLabels, labelOverrides);
  const EmptyIcon = icon;
  return (
    <Shell aria-label={data.title} className={cn("max-w-2xl", className)}>
      <ShellHeader
        icon={icon}
        title={data.title}
        subtitle={<Tag className="me-1.5">{data.kind}</Tag>}
      />
      <Panel className="flex min-h-64 flex-col items-center justify-center gap-2 p-5 text-center">
        <EmptyIcon
          weight="fill"
          aria-hidden="true"
          className="size-6 text-muted-foreground/60"
        />
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </Panel>
    </Shell>
  );
}

function ArtifactPanelSkeleton({
  data,
  icon = FileCode,
  view = "preview",
  tab = "preview",
  onOpen,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<ArtifactPanelProps, "loading">) {
  const labels = useLabels("artifact-panel", defaultLabels, labelOverrides);
  const count = Math.max(1, skeleton?.count ?? data?.versions.length ?? 3);
  const sourceLines = [86, 64, 78, 52, 70, 44, 74, 58];
  const canvas = (
    <div className="relative min-h-64 overflow-hidden">
      {tab === "source" ? (
        <div dir="ltr" aria-hidden="true" className="max-h-80 overflow-hidden py-3">
          {sourceLines.map((width, i) => (
            <div key={i} className="flex h-5 items-center">
              <Skeleton className="mx-3 h-3 w-4 shrink-0" />
              <Skeleton className="h-3" style={{ width: `${width}%` }} />
            </div>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="flex min-h-64 items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-2xl bg-tint-soft p-5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-3 h-6 w-4/5" />
            <Skeleton className="mt-2 h-3.5 w-full" />
            <Skeleton className="mt-1.5 h-3.5 w-2/3" />
            <div className="mt-5 flex gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <Shell className={cn("max-w-2xl", className)}>
      <ShellHeader
        icon={icon}
        title={<Skeleton className="h-5 w-40" />}
        subtitle={<Skeleton className="h-5 w-28 rounded-full" />}
        aside={
          <div aria-hidden="true" className="flex items-center gap-0.5">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="size-8 rounded-full" />
          </div>
        }
      />
      <SkeletonGroup label={labels.loading}>
        <div
          className="flex items-center justify-between gap-2 px-1.5 pb-2"
          aria-hidden="true"
        >
          <Skeleton className="h-7 w-36 rounded-full" />
          <div className="flex items-center gap-0.5">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="size-8 rounded-full" />
            {onOpen && <Skeleton className="size-8 rounded-full" />}
          </div>
        </div>
        {view === "versions" ? (
          <div aria-hidden="true" className="grid gap-1.5 @2xl:grid-cols-[13rem_1fr]">
            <Panel className="p-1.5">
              <ul aria-hidden="true" className="flex flex-col gap-0.5">
                {Array.from({ length: count }, (_, i) => (
                  <li key={i} className="rounded-xl px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-8" />
                      {i === 0 && <Skeleton className="h-5 w-14 rounded-full" />}
                    </div>
                    <Skeleton className="mt-1.5 h-3 w-full" />
                    <Skeleton className="mt-1 h-3 w-20" />
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel className="flex flex-col">{canvas}</Panel>
          </div>
        ) : (
          <Panel aria-hidden="true">{canvas}</Panel>
        )}
      </SkeletonGroup>
    </Shell>
  );
}

export function ArtifactPanel({
  data,
  loading = false,
  skeleton,
  ...props
}: ArtifactPanelProps) {
  const scaffoldLabels = useLabels("artifact-panel", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          {data.versions.length === 0 ? (
            <ArtifactPanelEmpty {...props} data={data} />
          ) : (
            <ArtifactPanelLoaded {...props} data={data} />
          )}
        </SkeletonScaffold>
      );
    }
    return <ArtifactPanelSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  if (data.versions.length === 0) {
    return <ArtifactPanelEmpty {...props} data={data} />;
  }
  return <ArtifactPanelLoaded {...props} data={data} />;
}

function ArtifactPanelLoaded({
  data,
  icon = FileCode,
  view = "preview",
  versionId,
  onVersionChange,
  tab: tabProp,
  onTabChange,
  onRestore,
  onCopy,
  onDownload,
  onOpen,
  labels: labelOverrides,
  className,
}: Omit<ArtifactPanelProps, "data" | "loading" | "skeleton"> & {
  data: { title: string; kind: string; versions: Array<ArtifactVersion> };
}) {
  const labels = useLabels("artifact-panel", defaultLabels, labelOverrides);
  const canvasRef = useRef<HTMLDivElement>(null);
  const { versions } = data;
  const latest = versions.length - 1;
  const [innerIndex, setInnerIndex] = useState(latest);
  const index = Math.max(
    versionId ? versions.findIndex((v) => v.id === versionId) : innerIndex,
    0,
  );
  const version = versions[index];
  const [innerTab, setInnerTab] = useState<ArtifactTab>("preview");
  const tab = tabProp ?? innerTab;
  const [direction, setDirection] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const [copied, setCopied] = useState(false);

  const go = (next: number, fromKeyboard = false) => {
    const clamped = Math.min(Math.max(next, 0), latest);
    if (clamped === index) {
      return;
    }
    // Slides follow reading order: newer versions enter from the end side.
    const rtl =
      canvasRef.current && getComputedStyle(canvasRef.current).direction === "rtl";
    setDirection((clamped > index ? 1 : -1) * (rtl ? -1 : 1));
    setKeyboard(fromKeyboard);
    setInnerIndex(clamped);
    onVersionChange?.(versions[clamped]);
  };

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(version.source);
    } catch {
      // Clipboard access can be denied; copying is best-effort.
    }
    onCopy?.(version.source);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const download = () => {
    if (onDownload) {
      return onDownload(version);
    }
    const url = URL.createObjectURL(new Blob([version.source], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: version.filename ?? `${data.title}.txt`,
    });
    a.click();
    URL.revokeObjectURL(url);
  };

  const canvas = (
    <div ref={canvasRef} className="relative min-h-64 overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={`${version.id}-${tab}`}
          custom={direction}
          initial={{ opacity: 0, x: direction * 16 }}
          animate={{
            opacity: 1,
            x: 0,
            transition: keyboard ? instant : { duration: 0.24, ease: EASE_OUT },
          }}
          exit={{ opacity: 0, x: direction * -16, transition: keyboard ? instant : exit }}
          className="h-full"
        >
          {tab === "preview" ? (
            <div className="flex min-h-64 items-center justify-center p-5">
              {version.preview}
            </div>
          ) : (
            <pre
              dir="ltr"
              className={cn(
                scrolling.y,
                "max-h-80 overflow-x-hidden py-3 font-mono text-xs leading-5",
              )}
            >
              {version.source.split("\n").map((line, i) => (
                <div key={i} className="flex">
                  <span
                    aria-hidden="true"
                    className="w-10 shrink-0 pe-3 text-end text-muted-foreground/60 select-none"
                  >
                    {i + 1}
                  </span>
                  <code className="min-w-0 pe-4 [overflow-wrap:anywhere] whitespace-pre-wrap">
                    {line}
                  </code>
                </div>
              ))}
            </pre>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <Shell aria-label={data.title} className={cn("max-w-2xl", className)}>
        <ShellHeader
          icon={icon}
          title={data.title}
          subtitle={
            <>
              <Tag className="me-1.5">{data.kind}</Tag>
              {version.createdAt}
            </>
          }
          aside={
            <div
              role="group"
              aria-label={labels.version}
              className="flex items-center gap-0.5"
              onKeyDown={(e) => {
                const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                const step = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
                if (step) {
                  e.preventDefault();
                  go(index + step, true);
                }
              }}
            >
              <IconButton
                icon={CaretLeft}
                iconWeight="bold"
                label={labels.previousVersion}
                className="rtl:[&_svg]:-scale-x-100"
                disabled={index === 0}
                onClick={(e) => go(index - 1, e.detail === 0)}
              />
              <span className="min-w-14 text-center font-mono text-xs text-muted-foreground tabular-nums">
                <TextMorph value={version.label} /> {labels.of} {versions.length}
              </span>
              <IconButton
                icon={CaretRight}
                iconWeight="bold"
                label={labels.nextVersion}
                className="rtl:[&_svg]:-scale-x-100"
                disabled={index === latest}
                onClick={(e) => go(index + 1, e.detail === 0)}
              />
            </div>
          }
        />
        <div className="flex items-center justify-between gap-2 px-1.5 pb-2">
          <Segmented
            label={labels.view}
            size="sm"
            value={tab}
            onValueChange={(t) => {
              setInnerTab(t);
              onTabChange?.(t);
            }}
            options={[
              { value: "preview", label: labels.preview },
              { value: "source", label: labels.source },
            ]}
          />
          <div className="flex items-center gap-0.5">
            <IconButton
              icon={copied ? Check : Copy}
              iconWeight={copied ? "bold" : "fill"}
              label={labels.copySource}
              tooltip={copied ? labels.copied : true}
              onClick={() => {
                // Clipboard failures are caught inside `copy`; the click itself
                // stays synchronous, so the promise is intentionally floating.
                void copy();
              }}
            />
            <IconButton
              icon={DownloadSimple}
              label={labels.download}
              tooltip
              onClick={download}
            />
            {onOpen && (
              <IconButton
                icon={ArrowSquareOut}
                label={labels.open}
                tooltip
                tooltipAlign="end"
                onClick={() => onOpen(version)}
              />
            )}
          </div>
        </div>
        {view === "versions" ? (
          <div className="grid gap-1.5 @2xl:grid-cols-[13rem_1fr]">
            <Panel className="p-1.5">
              <ul aria-label={labels.versions} className="flex flex-col gap-0.5">
                {[...versions].reverse().map((v) => {
                  const i = versions.indexOf(v);
                  const active = i === index;
                  return (
                    <li key={v.id}>
                      <Pressable
                        aria-current={active ? "true" : undefined}
                        onClick={(e) => go(i, e.detail === 0)}
                        className={cn(
                          listRowClasses({ current: active }),
                          "block px-3 py-2 text-foreground active:scale-[0.98]",
                        )}
                      >
                        <span className="flex items-center gap-2 text-[0.8125rem] font-medium">
                          {v.label}
                          {i === latest && (
                            <StatusPill size="sm" tone="positive">
                              {labels.current}
                            </StatusPill>
                          )}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                          {v.note}
                        </span>
                        <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground/80">
                          {v.createdAt}
                        </span>
                      </Pressable>
                    </li>
                  );
                })}
              </ul>
            </Panel>
            <Panel className="flex flex-col">
              {canvas}
              {index !== latest && (
                <div className="flex items-center justify-between gap-3 p-2 ps-4">
                  <p className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
                    <ClockCounterClockwise
                      weight="fill"
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    {labels.viewing(version.label, versions[latest].label)}
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onRestore?.(version)}
                  >
                    {labels.restore}
                  </Button>
                </div>
              )}
            </Panel>
          </div>
        ) : (
          <Panel>{canvas}</Panel>
        )}
        <p role="status" aria-live="polite" className="sr-only">
          {copied ? labels.sourceCopied : labels.status(version.label, tab)}
        </p>
      </Shell>
    </MotionConfig>
  );
}
