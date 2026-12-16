"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { pgBoolean, pgNumber, pgText } from "@/lib/playground";
import type { PlaygroundValues } from "@/lib/playground";
import { useMockRun } from "@registry/use-mock-run/use-mock-run";
import type { MockStep } from "@registry/use-mock-run/use-mock-run";
import { StatGrid } from "./stat-grid";
import type { Stat } from "./stat-grid";

type State = {
  mrr: number;
  active: number;
  latency: number;
  churn: number;
  tick: number;
};

const money = (n: number) => `$${(n / 1000).toFixed(1)}k`;
const trendOf = (base: Array<number>, last: number) => [...base.slice(1), last];

const mrrTrend = [41.2, 42.0, 41.8, 43.5, 44.1, 45.9, 46.4, 47.1].map((v) => v * 1000);
const activeTrend = [980, 1012, 1005, 1060, 1101, 1094, 1150, 1188];
const latencyTrend = [1.62, 1.58, 1.55, 1.49, 1.51, 1.44, 1.41, 1.38];
const churnTrend = [2.4, 2.3, 2.5, 2.2, 2.1, 2.3, 2.0, 1.9];

const initial: State = { mrr: 47_100, active: 1188, latency: 1.38, churn: 1.9, tick: 0 };

// New data lands every couple of seconds, like a live dashboard answer.
const script: Array<MockStep<State>> = [
  { delay: 1600, apply: (s) => ({ ...s, mrr: 47_920, active: 1204, tick: 1 }) },
  { delay: 1800, apply: (s) => ({ ...s, latency: 1.31, churn: 1.8, tick: 2 }) },
  { delay: 1800, apply: (s) => ({ ...s, mrr: 48_260, active: 1231, tick: 3 }) },
];

/** Keeps an amount or model name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

/** The same dashboard in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    locale: string;
    title: string;
    subtitle: string;
    stats: Record<"mrr" | "active" | "latency" | "churn", string>;
    lastWeek: string;
    goal: (target: string) => string;
    target: (target: string) => string;
    /** Latin "s" in every language: the value sits in a left-to-right number. */
    seconds: (n: string) => string;
  }
> = {
  en: {
    locale: "en-US",
    title: "October at a glance",
    subtitle: "Updated live from the billing and usage APIs",
    stats: {
      mrr: "Monthly recurring revenue",
      active: "Weekly active teams",
      latency: "Median response time",
      churn: "Logo churn",
    },
    lastWeek: "vs. last week",
    goal: (target) => `Goal ${target}`,
    target: (target) => `Target ${target}`,
    seconds: (n) => `${n}s`,
  },
  ar: {
    locale: "ar",
    title: "أكتوبر في لمحة",
    subtitle: "يُحدَّث مباشرة من واجهات الفوترة والاستخدام",
    stats: {
      mrr: "الإيراد الشهري المتكرر",
      active: "الفرق النشطة أسبوعيًا",
      latency: "متوسط زمن الاستجابة",
      churn: "معدل فقدان العملاء",
    },
    lastWeek: "مقارنة بالأسبوع الماضي",
    goal: (target) => `الهدف ${ltr(target)}`,
    target: (target) => `المستهدف ${ltr(target)}`,
    seconds: (n) => `${n}s`,
  },
};

export default function StatGridDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  if (props.variant === "Skeleton" || pgBoolean(props.playground, "loading", false)) {
    return <StatGridSkeletonDemo {...props} />;
  }
  return <StatGridLiveDemo {...props} />;
}

function StatGridSkeletonDemo({
  locale = "en",
  playground,
}: {
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const count = Math.min(4, Math.max(1, pgNumber(playground, "count", 4)));
  return (
    <StatGrid
      title={pgText(playground, "title", "") || text.title}
      subtitle={pgText(playground, "subtitle", "") || text.subtitle}
      data={null}
      loading
      skeleton={{ count }}
    />
  );
}

function StatGridLiveDemo({
  variant = "KPIs",
  autoplay = true,
  locale = "en",
  playground,
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const { state } = useMockRun<State>(initial, script, { autoplay });
  const display = pgText(playground, "display", "auto");
  const sparklines =
    display === "sparklines" ||
    display === "both" ||
    (display === "auto" && variant === "Sparklines");
  const showGoals =
    display === "goals" ||
    display === "both" ||
    (display === "auto" && variant !== "Sparklines");
  const showDeltas = pgBoolean(playground, "showDeltas", true);
  const showHints = pgBoolean(playground, "showHints", true);
  const clickable = pgBoolean(playground, "clickable", false);
  const count = Math.min(4, Math.max(1, pgNumber(playground, "count", 4)));

  const stats: Array<Stat> = [
    {
      id: "mrr",
      label: text.stats.mrr,
      value: money(state.mrr),
      delta: showDeltas ? 9.6 + state.tick * 0.4 : undefined,
      trend: trendOf(mrrTrend, state.mrr),
      goal: showGoals
        ? { ratio: state.mrr / 60_000, label: text.goal("$60k") }
        : undefined,
    },
    {
      id: "active",
      label: text.stats.active,
      value: state.active.toLocaleString("en-US"),
      delta: showDeltas ? 7.9 + state.tick * 0.3 : undefined,
      trend: trendOf(activeTrend, state.active),
      hint: showHints ? text.lastWeek : undefined,
      goal: showGoals
        ? { ratio: state.active / 1500, label: text.goal("1,500") }
        : undefined,
    },
    {
      id: "latency",
      label: text.stats.latency,
      value: text.seconds(state.latency.toFixed(2)),
      delta: showDeltas ? -((1.62 - state.latency) / 1.62) * 100 : undefined,
      higherIsBetter: false,
      trend: trendOf(latencyTrend, state.latency),
      hint: showHints ? "opus-5.5" : undefined,
      goal: showGoals
        ? { ratio: 1.2 / state.latency, label: text.target(text.seconds("1.2")) }
        : undefined,
    },
    {
      id: "churn",
      label: text.stats.churn,
      value: `${state.churn.toFixed(1)}%`,
      delta: showDeltas ? -((2.4 - state.churn) / 2.4) * 100 : undefined,
      higherIsBetter: false,
      trend: trendOf(churnTrend, state.churn),
      goal: showGoals
        ? { ratio: 1.5 / state.churn, label: text.target("1.5%") }
        : undefined,
    },
  ].slice(0, count);

  return (
    <StatGrid
      title={pgText(playground, "title", "") || text.title}
      subtitle={pgText(playground, "subtitle", "") || text.subtitle}
      sparklines={sparklines}
      onSelect={clickable ? () => {} : undefined}
      data={stats}
    />
  );
}
