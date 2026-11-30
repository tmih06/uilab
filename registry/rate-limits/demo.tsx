"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { RateLimits } from "./rate-limits";
import type { QueuedCall, RateLimit } from "./rate-limits";

/** The same account in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    locale: string;
    buckets: Record<string, string>;
    queue: Record<string, string>;
  }
> = {
  en: {
    locale: "en-US",
    buckets: { req: "Requests", in: "Input tokens", out: "Output tokens" },
    queue: {
      q1: "summarize release notes",
      q2: "draft changelog section",
      q3: "translate announcement",
    },
  },
  ar: {
    locale: "ar",
    buckets: { req: "الطلبات", in: "رموز الإدخال", out: "رموز الإخراج" },
    queue: {
      q1: "تلخيص ملاحظات الإصدار",
      q2: "مسودة قسم سجل التغييرات",
      q3: "ترجمة الإعلان",
    },
  },
};

type State = {
  limits: Array<RateLimit>;
  queued: Array<QueuedCall>;
  retryAfterMs: number;
};

const full: Array<RateLimit> = [
  { id: "req", label: "Requests", limit: 4000, remaining: 4000, resetsInMs: 0 },
  {
    id: "in",
    label: "Input tokens",
    limit: 2_000_000,
    remaining: 2_000_000,
    resetsInMs: 0,
  },
  {
    id: "out",
    label: "Output tokens",
    limit: 400_000,
    remaining: 400_000,
    resetsInMs: 0,
  },
];

/** One API call: spends from every bucket and starts the reset timers. */
const call = (input: number, output: number, delay = 700): MockStep<State> => ({
  delay,
  apply: (s) => ({
    ...s,
    limits: s.limits.map((l) => {
      const spent = l.id === "req" ? 180 : l.id === "in" ? input : output;
      return {
        ...l,
        remaining: Math.max(0, l.remaining - spent),
        resetsInMs: l.resetsInMs || 12_000,
      };
    }),
  }),
});

const refill = (ids: Array<string>): MockStep<State> => ({
  delay: 0,
  apply: (s) => ({
    ...s,
    limits: s.limits.map((l) =>
      ids.includes(l.id) ? { ...l, remaining: l.limit, resetsInMs: 0 } : l,
    ),
  }),
});

const healthy: Array<MockStep<State>> = [
  wait(600),
  call(180_000, 38_000),
  call(240_000, 52_000),
  call(120_000, 21_000),
  call(310_000, 64_000),
  call(90_000, 18_000),
  wait(2400),
  refill(["req", "in", "out"]),
  call(150_000, 30_000, 900),
];

const queue: Array<QueuedCall> = [
  { id: "q1", label: "summarize release notes", tokens: 42_000 },
  { id: "q2", label: "draft changelog section", tokens: 28_000 },
  { id: "q3", label: "translate announcement", tokens: 19_000 },
];

const throttled: Array<MockStep<State>> = [
  wait(700),
  call(380_000, 140_000),
  call(420_000, 160_000),
  call(300_000, 100_000),
  { delay: 400, apply: (s) => ({ ...s, queued: queue, retryAfterMs: 8000 }) },
  wait(8200),
  refill(["out"]),
  { delay: 0, apply: (s) => ({ ...s, retryAfterMs: 0 }) },
  ...queue.map((q) => ({
    delay: 700,
    apply: (s: State) => ({
      ...s,
      queued: s.queued.filter((x) => x.id !== q.id),
      limits: s.limits.map((l) =>
        l.id === "out"
          ? { ...l, remaining: l.remaining - (q.tokens ?? 0), resetsInMs: 12_000 }
          : l,
      ),
    }),
  })),
];

export default function RateLimitsDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <RateLimitsSkeletonDemo />;
  }
  return <RateLimitsLiveDemo {...props} />;
}

function RateLimitsSkeletonDemo() {
  return <RateLimits data={null} loading skeleton={{ count: full.length }} />;
}

function RateLimitsLiveDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const isThrottled = variant === "Throttled";
  const idle: State = { limits: full, queued: [], retryAfterMs: 0 };
  // Without the walkthrough, Throttled opens at the moment the calls are queued.
  const { state, setState } = useMockRun<State>(
    isThrottled && !autoplay
      ? throttled.slice(0, 5).reduce((s, step) => step.apply(s), idle)
      : idle,
    isThrottled ? throttled : healthy,
    { autoplay },
  );

  return (
    <RateLimits
      data={{
        model: "opus-5.5 · Tier 3",
        ...state,
        // Text is added at render time, so the run itself stays language-free.
        limits: state.limits.map((l) => ({ ...l, label: text.buckets[l.id] })),
        queued: state.queued.map((q) => ({ ...q, label: text.queue[q.id] })),
      }}
      onRetry={() =>
        setState((s) => ({
          ...s,
          retryAfterMs: 0,
          limits: s.limits.map((l) => ({ ...l, remaining: l.limit, resetsInMs: 0 })),
        }))
      }
    />
  );
}
