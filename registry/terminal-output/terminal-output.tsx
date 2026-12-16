// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowDown,
  Check,
  CheckCircle,
  CircleNotch,
  Copy,
  Stop,
  TerminalWindow,
  XCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/action-button";
import { TextMorph } from "@/components/ui/text-morph";
import { StatusPill } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { enter } from "@/lib/motion-tokens";
import { scrolling } from "@/lib/recipes";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { cn } from "@/lib/utils";

export type TerminalLine = {
  text: string;
  /** `stderr` lines are tinted and marked; `info` lines are muted. */
  stream?: "stdout" | "stderr" | "info";
};

export type TerminalRun = {
  command: string;
  cwd?: string;
  lines: Array<TerminalLine>;
  status: "running" | "success" | "failed";
  exitCode?: number;
  /** Final duration; while running the header counts up on its own. */
  durationMs?: number;
};

export type TerminalOutputSkeletonOptions = {
  /** Number of output line placeholders before the real output is known. */
  count?: number;
};

export type TerminalOutputProps = {
  /** Pass null while the first payload is loading. */
  data: TerminalRun | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: TerminalOutputSkeletonOptions;
  /** Shows a Stop button while the command runs. */
  onStop?: () => void;
  /** Called with the full output after it is copied to the clipboard. */
  onCopy?: (text: string) => void;
  /** Height in px after which the output scrolls. */
  maxHeight?: number;
  /** UI strings, for translating the chrome. Output itself is shown as is. */
  labels?: Partial<TerminalOutputLabels>;
  className?: string;
};

export type TerminalOutputLabels = {
  /** Screen-reader announcement while the payload is loading. */
  loading: string;
  running: string;
  exit: (code: number) => string;
  /** Screen-reader names of the panel and the output log. */
  region: (command: string) => string;
  output: (command: string) => string;
  waiting: string;
  /** Screen-reader prefix of stderr lines. */
  error: string;
  jump: string;
  /** Footer count; `n` is an animated number. */
  lines: (n: ReactNode, count: number) => ReactNode;
  copy: string;
  copied: string;
  stop: string;
  /** Announced when the command ends. */
  finished: (command: string, success: boolean, code: number, time: string) => string;
};

const defaultLabels: TerminalOutputLabels = {
  loading: "Loading terminal output",
  running: "Running",
  exit: (code) => `Exit ${code}`,
  region: (command) => `Terminal: ${command}`,
  output: (command) => `Output of ${command}`,
  waiting: "Waiting for output…",
  error: "Error: ",
  jump: "Jump to latest",
  lines: (n, count) => (
    <>
      {n} {count === 1 ? "line" : "lines"}
    </>
  ),
  copy: "Copy",
  copied: "Copied",
  stop: "Stop",
  finished: (command, success, code, time) =>
    `${command} ${success ? "finished" : "failed"} with exit code ${code} after ${time}`,
};

const statuses = {
  running: { icon: CircleNotch, tone: "brand" },
  success: { icon: CheckCircle, tone: "positive" },
  failed: { icon: XCircle, tone: "negative" },
} as const;

const formatDuration = (ms: number) =>
  ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;

function useElapsed(running: boolean) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) {
      return;
    }
    const start = performance.now();
    const timer = setInterval(() => setElapsed(performance.now() - start), 100);
    return () => clearInterval(timer);
  }, [running]);
  return elapsed;
}

export function TerminalOutput({
  data,
  loading = false,
  skeleton,
  ...props
}: TerminalOutputProps) {
  const scaffoldLabels = useLabels("terminal-output", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <TerminalOutputLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <TerminalOutputSkeleton {...props} skeleton={skeleton} />;
  }
  return <TerminalOutputLoaded {...props} data={data} />;
}

function TerminalOutputSkeleton({
  maxHeight = 280,
  onStop,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<TerminalOutputProps, "data" | "loading">) {
  const labels = useLabels("terminal-output", defaultLabels, labelOverrides);
  const lines = skeleton?.count ?? 7;
  const widths = ["w-3/5", "w-11/12", "w-4/5", "w-2/5", "w-10/12", "w-1/2", "w-2/3"];

  return (
    <Shell className={cn("max-w-xl", className)}>
      <SkeletonGroup label={labels.loading}>
        <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
          <Skeleton className="size-9 rounded-xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-48" />
            <Skeleton className="h-2.5 w-32" />
          </div>
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
        <Panel className="relative">
          <div
            dir="ltr"
            style={{ maxHeight }}
            className="flex flex-col gap-2 overflow-hidden rounded-2xl px-4 py-3"
          >
            {Array.from({ length: lines }, (_, i) => (
              <Skeleton
                key={i}
                className={cn("h-3", widths[i % widths.length])}
                style={{ animationDelay: `${i * 90}ms` }}
              />
            ))}
          </div>
        </Panel>
        <footer className="flex min-h-11 items-center justify-between gap-3 py-1.5 ps-3.5 pe-1.5">
          <Skeleton className="h-3 w-14" />
          <div className="flex gap-1.5">
            <Skeleton className="h-8 w-20 rounded-full" />
            {onStop && <Skeleton className="h-8 w-16 rounded-full" />}
          </div>
        </footer>
      </SkeletonGroup>
    </Shell>
  );
}

function TerminalOutputLoaded({
  data,
  onStop,
  onCopy,
  maxHeight = 280,
  labels: labelOverrides,
  className,
}: Omit<TerminalOutputProps, "data" | "loading" | "skeleton"> & { data: TerminalRun }) {
  const labels = useLabels("terminal-output", defaultLabels, labelOverrides);
  const { command, cwd, lines, status, exitCode, durationMs } = data;
  const running = status === "running";
  const elapsed = useElapsed(running);
  const scroller = useRef<HTMLDivElement>(null);
  const [stick, setStick] = useState(true);
  // Line count when the reader scrolled away; anything after it is unseen.
  const [seen, setSeen] = useState(0);
  const [copied, setCopied] = useState(false);
  const StatusIcon = statuses[status].icon;
  const reduce = useReducedMotion();

  const time = formatDuration(running ? elapsed : (durationMs ?? 0));
  const code = exitCode ?? (status === "success" ? 0 : 1);
  const statusText = running ? labels.running : labels.exit(code);

  // Follow new output unless the reader has scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lines.length, stick]);
  const unseen = !stick && lines.length > seen;

  const onScroll = () => {
    const el = scroller.current;
    if (!el) {
      return;
    }
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (stick && !atBottom) {
      setSeen(lines.length);
    }
    setStick(atBottom);
  };

  const jump = () => {
    const el = scroller.current;
    if (!el) {
      return;
    }
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    setStick(true);
  };

  const copy = async () => {
    const text = lines.map((l) => l.text).join("\n");
    await navigator.clipboard?.writeText(text).catch(() => {});
    onCopy?.(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <MotionConfig reducedMotion="user">
      <Shell aria-label={labels.region(command)} className={cn("max-w-xl", className)}>
        <ShellHeader
          icon={TerminalWindow}
          title={
            <span dir="ltr" className="font-mono text-[0.8125rem] font-normal">
              <span className="text-muted-foreground select-none">$ </span>
              {command}
            </span>
          }
          subtitle={
            cwd && (
              <span dir="ltr" className="font-mono text-xs">
                {cwd}
              </span>
            )
          }
          aside={
            <StatusPill tone={statuses[status].tone} className="h-7">
              <StatusIcon
                weight={running ? "bold" : "fill"}
                className={cn(
                  "size-3.5",
                  running && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              {statusText}
              <span className="font-mono tabular-nums opacity-70">· {time}</span>
            </StatusPill>
          }
        />
        <Panel className="relative">
          <div
            ref={scroller}
            onScroll={onScroll}
            role="log"
            aria-live="polite"
            aria-label={labels.output(command)}
            tabIndex={0}
            // Output reads left to right in any language.
            dir="ltr"
            style={{ maxHeight }}
            className={cn(
              scrolling.y,
              "overflow-x-hidden rounded-2xl py-3 font-mono text-xs leading-5",
            )}
          >
            {lines.length === 0 && (
              <p dir="auto" className="px-4 text-muted-foreground">
                {labels.waiting}
              </p>
            )}
            {lines.map((line, i) => (
              <p
                key={i}
                className={cn(
                  "flex gap-2 px-4 whitespace-pre-wrap",
                  line.stream === "stderr" && "bg-negative/10 text-negative",
                  line.stream === "info" && "text-muted-foreground",
                )}
              >
                <span aria-hidden="true" className="w-2 shrink-0 select-none">
                  {line.stream === "stderr" ? "!" : ""}
                </span>
                <span className="min-w-0 break-words">
                  {line.stream === "stderr" && (
                    <span className="sr-only">{labels.error}</span>
                  )}
                  {line.text || " "}
                </span>
              </p>
            ))}
          </div>
          <AnimatePresence>
            {unseen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, transition: { duration: 0.12 } }}
                transition={enter}
                className="absolute end-3 bottom-3"
              >
                <Button
                  icon={ArrowDown}
                  iconWeight="bold"
                  onClick={jump}
                  className="h-7 px-3 text-xs"
                >
                  {labels.jump}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>
        <footer className="flex min-h-11 items-center justify-between gap-3 py-1.5 ps-3.5 pe-1.5">
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {labels.lines(<TextMorph value={String(lines.length)} />, lines.length)}
          </p>
          <div className="flex gap-1.5">
            <Button
              icon={copied ? Check : Copy}
              iconWeight={copied ? "bold" : "fill"}
              onClick={() => void copy()}
              disabled={!lines.length}
            >
              {copied ? labels.copied : labels.copy}
            </Button>
            {running && onStop && (
              <Button variant="danger" icon={Stop} onClick={onStop}>
                {labels.stop}
              </Button>
            )}
          </div>
        </footer>
        <p role="status" aria-live="polite" className="sr-only">
          {running ? "" : labels.finished(command, status === "success", code, time)}
        </p>
      </Shell>
    </MotionConfig>
  );
}
