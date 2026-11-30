"use client";

import { Paperclip } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { ContextWindowMeter } from "./context-window-meter";
import type { ContextSegment } from "./context-window-meter";

type State = { segments: Array<ContextSegment>; compacting: boolean };

const LIMIT = 200_000;

/** Keeps a Latin name or number in reading order inside RTL text. */
const ltr = (text: string) => `\u2066${text}\u2069`;

type Segment = "history" | "files" | "tools" | "system";

/** `copy.segments` is total over `Segment`, so membership validates the type. */
const isSegment = (id: string): id is Segment =>
  id === "history" || id === "files" || id === "tools" || id === "system";

/** The same session in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    locale: string;
    segments: Record<Segment, { label: string; detail: string }>;
    prompt: string;
  }
> = {
  en: {
    locale: "en-US",
    segments: {
      history: { label: "Conversation", detail: "22 turns" },
      files: { label: "Workspace files", detail: "4 open" },
      tools: { label: "MCP tools", detail: "github, linear" },
      system: { label: "Instructions", detail: "AGENTS.md" },
    },
    prompt: "Refactor the billing webhooks to use the new event schema…",
  },
  ar: {
    locale: "ar",
    segments: {
      history: { label: "المحادثة", detail: "22 دورة" },
      files: { label: "ملفات مساحة العمل", detail: "4 مفتوحة" },
      tools: { label: `أدوات ${ltr("MCP")}`, detail: "github, linear" },
      system: { label: "التعليمات", detail: "AGENTS.md" },
    },
    prompt: "أعد هيكلة webhooks الفوترة لتستخدم مخطط الأحداث الجديد…",
  },
};

const base = (history: number, files: number): Array<ContextSegment> => [
  { id: "history", label: "", tokens: history },
  { id: "files", label: "", tokens: files },
  { id: "tools", label: "", tokens: 11_840, pinned: true },
  { id: "system", label: "", tokens: 3210, pinned: true },
];

const set = (id: string, tokens: number) => (s: State) => ({
  ...s,
  segments: s.segments.map((seg) => (seg.id === id ? { ...seg, tokens } : seg)),
});

/** One conversation turn every ~900ms. */
const turns = (
  id: string,
  from: number,
  deltas: Array<number>,
): Array<MockStep<State>> => {
  let total = from;
  return deltas.map((d) => {
    total += d;
    return { delay: 900, apply: set(id, total) };
  });
};

const compact = (history: number): Array<MockStep<State>> => [
  { delay: 0, apply: (s) => ({ ...s, compacting: true }) },
  { delay: 1400, apply: (s) => ({ ...set("history", history)(s), compacting: false }) },
];

const growing: Array<MockStep<State>> = [
  ...turns("history", 18_400, [3200, 5800, 2100, 6400]),
  { delay: 900, apply: set("files", 31_900) },
  ...turns("history", 35_900, [4300, 7100, 2600]),
];

const nearLimit: Array<MockStep<State>> = [
  ...turns("history", 92_000, [6200, 9400, 8100, 11_300]),
  wait(1600),
  ...compact(21_600),
];

export default function ContextWindowMeterDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <ContextWindowMeterSkeletonDemo />;
  }
  return <ContextWindowMeterLiveDemo {...props} />;
}

function ContextWindowMeterSkeletonDemo() {
  return (
    <ContextWindowMeter
      data={null}
      loading
      skeleton={{ count: 4 }}
      onCompact={() => {}}
      variant="card"
    />
  );
}

function ContextWindowMeterLiveDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const near = variant === "Near limit";
  const initial: State = {
    segments: near ? base(92_000, 38_600) : base(18_400, 23_500),
    compacting: false,
  };
  const { state, setState } = useMockRun<State>(initial, near ? nearLimit : growing, {
    autoplay,
  });

  const onCompact = () => {
    setState((s) => ({ ...s, compacting: true }));
    setTimeout(
      () => setState((s) => ({ ...set("history", 21_600)(s), compacting: false })),
      1400,
    );
  };

  const meter = (
    <ContextWindowMeter
      data={{
        limit: LIMIT,
        // Text is added at render time, so the run itself stays language-free.
        segments: state.segments.map((s) => ({
          ...s,
          ...(isSegment(s.id) ? text.segments[s.id] : undefined),
        })),
        model: "opus-5.5",
      }}
      compacting={state.compacting}
      onCompact={onCompact}
      variant={variant === "Inline" ? "inline" : "card"}
    />
  );

  if (variant !== "Inline") {
    return meter;
  }

  // Inline sits in a composer footer.
  return (
    <div className="w-full max-w-xl rounded-[1.375rem] bg-surface p-1.5">
      <p className="rounded-2xl bg-surface-inset px-4 pt-3.5 pb-6 text-sm text-muted-foreground">
        {text.prompt}
      </p>
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Paperclip weight="fill" className="size-3.5" aria-hidden="true" />
          <span className="font-mono">webhooks.ts</span>
        </span>
        {meter}
      </div>
    </div>
  );
}
