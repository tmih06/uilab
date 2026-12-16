// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { ArrowClockwise, Check, Clock, Gauge, Hourglass } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/action-button";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonLine,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextMorph } from "@/components/ui/text-morph";
import { StatusPill } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { enter, exit, spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type RateLimit = {
  id: string;
  /** e.g. "Requests", "Input tokens". Shown with "/ min". */
  label: string;
  limit: number;
  remaining: number;
  /** Time until this bucket refills, in ms. */
  resetsInMs: number;
};

export type QueuedCall = {
  id: string;
  label: string;
  /** Tokens the call will spend, if known. */
  tokens?: number;
};

export type RateLimitsSkeletonOptions = {
  /** Number of bucket row placeholders before the real cardinality is known. */
  count?: number;
};

export type RateLimitsProps = {
  /** Pass null while the limits are loading. */
  data: {
    /** e.g. "opus-5.5 · Tier 3". */
    model?: string;
    limits: Array<RateLimit>;
    /** Calls waiting for capacity, oldest first. */
    queued?: Array<QueuedCall>;
    /** Set when the API answered 429; counts down locally. */
    retryAfterMs?: number;
  } | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: RateLimitsSkeletonOptions;
  onRetry?: () => void;
  /** BCP 47 locale for counts, e.g. `he-IL`. */
  locale?: string;
  /** UI strings, for translating the card. */
  labels?: Partial<RateLimitsLabels>;
  className?: string;
};

export type RateLimitsLabels = {
  /** Screen-reader announcement while the card is loading. */
  loading: string;
  title: string;
  healthy: string;
  throttled: string;
  /** Unit after each bucket's label. */
  perMinute: string;
  /** `remaining` is the coloured, animated number. */
  left: (remaining: ReactNode, limit: string) => ReactNode;
  meter: (label: string) => string;
  meterValue: (remaining: string, limit: string, resets: string) => string;
  full: string;
  /** `time` is the animated countdown. */
  resetsIn: (time: ReactNode) => ReactNode;
  /** Seconds in text, e.g. "8s". */
  seconds: (n: number) => string;
  /** Seconds on screen; `n` is the animated number, so keep the unit outside it. */
  countdown: (n: ReactNode) => ReactNode;
  outOf: (label: string) => string;
  rateLimited: string;
  capacityBack: string;
  /** `time` is the animated countdown. */
  retryAfter: (time: ReactNode) => ReactNode;
  /** Spoken value of the retry bar. */
  retryAfterText: (time: string) => string;
  retryNow: string;
  timeUntilRetry: string;
  waiting: (count: number) => string;
  tokens: (tokens: string) => string;
  cleared: string;
  limited: (time: string) => string;
};

const defaultLabels: RateLimitsLabels = {
  loading: "Loading rate limits",
  title: "Rate limits",
  healthy: "Healthy",
  throttled: "Throttled",
  perMinute: "/ min",
  left: (remaining, limit) => (
    <>
      {remaining} of {limit} left
    </>
  ),
  meter: (label) => `${label} per minute remaining`,
  meterValue: (remaining, limit, resets) =>
    `${remaining} of ${limit} left, resets in ${resets}`,
  full: "Full",
  resetsIn: (time) => <>Resets in {time}</>,
  seconds: (n) => `${n}s`,
  countdown: (n) => <>{n}s</>,
  outOf: (label) => `Out of ${label.toLowerCase()}`,
  rateLimited: "Rate limited",
  capacityBack: "Capacity is back — queued calls can run",
  retryAfter: (time) => <>Retry after {time}</>,
  retryAfterText: (time) => `Retry after ${time}`,
  retryNow: "Retry now",
  timeUntilRetry: "Time until retry",
  waiting: (count) => `${count} ${count === 1 ? "call" : "calls"} waiting`,
  tokens: (tokens) => `${tokens} tok`,
  cleared: "Rate limit cleared",
  limited: (time) => `Rate limited, retry after ${time}`,
};

const Context = createContext({ labels: defaultLabels, locale: "en-US" });

const compactWith = (locale: string) => (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 10_000
      ? `${Math.round(n / 1000)}k`
      : n.toLocaleString(locale);

const whole = (ms: number) => Math.max(0, Math.ceil(ms / 1000));
const secondsWith = (labels: RateLimitsLabels) => (ms: number) =>
  labels.seconds(whole(ms));
/** The unit stays outside the rolling digits, so it lands on the correct side in RTL. */
const countdownWith = (labels: RateLimitsLabels) => (ms: number) =>
  labels.countdown(<TextMorph value={String(whole(ms))} />);

/** Counts `ms` down to zero, restarting whenever a new value comes in. */
function useCountdown(ms: number) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    const end = Date.now() + ms;
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [ms]);
  return left;
}

function Bucket({ limit }: { limit: RateLimit }) {
  const { labels, locale } = useContext(Context);
  const compact = compactWith(locale);
  const seconds = secondsWith(labels);
  const countdown = countdownWith(labels);
  const ratio = limit.limit ? limit.remaining / limit.limit : 0;
  const resets = useCountdown(limit.resetsInMs);
  const tone = limit.remaining === 0 ? "negative" : ratio < 0.2 ? "warning" : "brand";

  return (
    <li className="py-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.8125rem]">
        <span>
          {limit.label}
          <span className="text-muted-foreground"> {labels.perMinute}</span>
        </span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {labels.left(
            <span
              className={cn(
                "text-foreground",
                tone === "negative" && "text-negative",
                tone === "warning" && "text-warning",
              )}
            >
              <TextMorph value={compact(limit.remaining)} />
            </span>,
            compact(limit.limit),
          )}
        </span>
      </div>
      <ProgressBar
        kind="meter"
        striped
        tone={tone}
        value={limit.remaining}
        max={limit.limit}
        label={labels.meter(limit.label)}
        valueText={labels.meterValue(
          limit.remaining.toLocaleString(locale),
          limit.limit.toLocaleString(locale),
          seconds(resets),
        )}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        {limit.remaining === limit.limit
          ? labels.full
          : labels.resetsIn(countdown(resets))}
      </p>
    </li>
  );
}

export function RateLimits({
  data,
  loading = false,
  skeleton,
  ...props
}: RateLimitsProps) {
  const scaffoldLabels = useLabels("rate-limits", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <RateLimitsLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <RateLimitsSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <RateLimitsLoaded {...props} data={data} />;
}

function RateLimitsLoaded({
  data,
  onRetry,
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<RateLimitsProps, "data" | "loading" | "skeleton"> & {
  data: NonNullable<RateLimitsProps["data"]>;
}) {
  const locale = useLocale(localeProp);
  const labels = useLabels("rate-limits", defaultLabels, labelOverrides);
  const compact = compactWith(locale);
  const seconds = secondsWith(labels);
  const countdown = countdownWith(labels);
  const list = useRef<HTMLUListElement>(null);
  // Calls leave the queue toward the end edge.
  const [rtl, setRtl] = useState(false);
  useEffect(() => {
    setRtl(!!list.current && getComputedStyle(list.current).direction === "rtl");
  }, []);
  const { limits, queued = [], retryAfterMs = 0 } = data;
  const retryLeft = useCountdown(retryAfterMs);
  const empty = limits.find((l) => l.remaining === 0);
  const throttled = retryAfterMs > 0 || Boolean(empty);
  const canRetry = throttled && retryLeft === 0;

  return (
    <Context.Provider value={{ labels, locale }}>
      <MotionConfig reducedMotion="user">
        <Shell aria-label={labels.title} className={cn("max-w-md", className)}>
          <ShellHeader
            icon={Gauge}
            title={labels.title}
            subtitle={
              data.model && <span className="font-mono text-xs">{data.model}</span>
            }
            aside={
              <StatusPill
                size="sm"
                tone={throttled ? "warning" : "positive"}
                icon={throttled ? Hourglass : Check}
                iconWeight={throttled ? "fill" : "bold"}
                className="h-auto px-2 py-0.5 text-xs"
              >
                {throttled ? labels.throttled : labels.healthy}
              </StatusPill>
            }
          />

          <Panel className="px-4 py-1.5">
            <ul ref={list}>
              {limits.map((l) => (
                <Bucket key={l.id} limit={l} />
              ))}
            </ul>
          </Panel>

          <AnimatePresence initial={false}>
            {throttled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{
                  opacity: 1,
                  height: "auto",
                  transition: { height: spring, opacity: enter },
                }}
                exit={{ opacity: 0, height: 0, transition: exit }}
                className="overflow-hidden"
              >
                <div className="mt-1.5 rounded-2xl bg-warning/10 p-4">
                  <div className="flex items-center gap-3">
                    <Clock
                      weight="fill"
                      className="size-4 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.8125rem] font-medium">
                        {empty ? labels.outOf(empty.label) : labels.rateLimited}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {canRetry
                          ? labels.capacityBack
                          : labels.retryAfter(countdown(retryLeft))}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      icon={ArrowClockwise}
                      iconWeight="bold"
                      disabled={!canRetry}
                      onClick={onRetry}
                    >
                      {labels.retryNow}
                    </Button>
                  </div>
                  {retryAfterMs > 0 && (
                    <ProgressBar
                      size="sm"
                      striped
                      tone="warning"
                      value={retryLeft}
                      max={retryAfterMs}
                      label={labels.timeUntilRetry}
                      valueText={labels.retryAfterText(seconds(retryLeft))}
                      className="mt-3 bg-warning/15"
                    />
                  )}
                  {queued.length > 0 && (
                    <>
                      <p className="mt-3 mb-1 text-xs text-muted-foreground">
                        {labels.waiting(queued.length)}
                      </p>
                      <ul>
                        <AnimatePresence initial={false}>
                          {queued.map((q) => (
                            <motion.li
                              key={q.id}
                              layout="position"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{
                                opacity: 1,
                                y: 0,
                                transition: enter,
                              }}
                              exit={{
                                opacity: 0,
                                x: rtl ? -8 : 8,
                                transition: exit,
                              }}
                              transition={{ layout: spring }}
                              className="flex items-center gap-2 py-1 text-[0.8125rem]"
                            >
                              <span
                                className="size-1.5 shrink-0 rounded-full bg-warning"
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 truncate font-mono text-xs">
                                {q.label}
                              </span>
                              {q.tokens !== undefined && (
                                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                                  {labels.tokens(compact(q.tokens))}
                                </span>
                              )}
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <p role="status" aria-live="polite" className="sr-only">
            {throttled
              ? canRetry
                ? labels.cleared
                : labels.limited(seconds(retryAfterMs))
              : ""}
          </p>
        </Shell>
      </MotionConfig>
    </Context.Provider>
  );
}

/** Skeleton line for spots where a `<div>` would be invalid HTML, like inside the header's `<p>`. */
function RateLimitsSkeleton({
  data,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<RateLimitsProps, "loading">) {
  const labels = useLabels("rate-limits", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.limits.length ?? 3;
  // Refetching a throttled card keeps a neutral placeholder for the retry and
  // queue area — never warning-tinted, so it can't be read as a real 429.
  const throttledHint =
    data !== null &&
    data !== undefined &&
    ((data.retryAfterMs ?? 0) > 0 ||
      (data.queued?.length ?? 0) > 0 ||
      data.limits.some((l) => l.remaining === 0));
  const queuedRows = data?.queued?.length ?? 0;

  return (
    <Shell aria-label={labels.title} className={cn("max-w-md", className)}>
      <ShellHeader
        icon={Gauge}
        title={labels.title}
        subtitle={<SkeletonLine className="h-3 w-24" />}
        aside={<Skeleton className="h-5 w-16 rounded-full" />}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel className="px-4 py-1.5">
          <ul>
            {Array.from({ length: count }, (_, i) => (
              <li key={i} className="py-2.5">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
                <Skeleton className="mt-1 h-2.5 w-16" />
              </li>
            ))}
          </ul>
        </Panel>
        {throttledHint && (
          <div className="mt-1.5 rounded-2xl bg-tint-soft p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-24" />
              </div>
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
            {(data?.retryAfterMs ?? 0) > 0 && (
              <Skeleton className="mt-3 h-1.5 w-full rounded-full" />
            )}
            {queuedRows > 0 && (
              <>
                <Skeleton className="mt-3 mb-1 h-2.5 w-20" />
                <ul>
                  {Array.from({ length: queuedRows }, (_, i) => (
                    <li key={i} className="flex items-center gap-2 py-1">
                      <Skeleton className="size-1.5 shrink-0 rounded-full" />
                      <span className="min-w-0 flex-1">
                        <Skeleton className="h-3 w-32 max-w-full" />
                      </span>
                      <Skeleton className="h-2.5 w-10" />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </SkeletonGroup>
    </Shell>
  );
}
