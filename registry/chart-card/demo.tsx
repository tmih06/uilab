"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { ChartCard } from "./chart-card";
import type { ChartCardLabels, ChartSeries, ChartType } from "./chart-card";

type Dataset = {
  title: string;
  subtitle: string;
  labels: Array<string>;
  series: Array<ChartSeries>;
  format?: (n: number) => string;
  total: (series: Array<ChartSeries>) => string;
  partialLast?: boolean;
};

const weeks = [
  "Sep 8",
  "Sep 15",
  "Sep 22",
  "Sep 29",
  "Oct 6",
  "Oct 13",
  "Oct 20",
  "Oct 27",
];
const hours = ["09", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"];
const sum = (values: Array<number>) => values.reduce((n, v) => n + v, 0);
const money = (n: number) => `$${n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : n}`;

const datasets: Record<ChartType, Dataset> = {
  bar: {
    title: "Weekly signups",
    subtitle: "Self-serve vs. sales-led · last 8 weeks",
    labels: weeks,
    series: [
      {
        id: "self",
        label: "Self-serve",
        values: [412, 468, 431, 520, 588, 610, 654, 402],
      },
      { id: "sales", label: "Sales-led", values: [96, 104, 88, 131, 120, 142, 150, 71] },
    ],
    total: (s) => Math.round(sum(s.flatMap((x) => x.values))).toLocaleString("en-US"),
    partialLast: true,
  },
  line: {
    title: "Response latency",
    subtitle: "opus-5.5 · today · latest p95",
    labels: hours,
    series: [
      {
        id: "p50",
        label: "p50",
        values: [1.2, 1.1, 1.3, 1.4, 1.2, 1.5, 1.6, 1.4, 1.3, 1.2, 1.1, 1.0],
      },
      {
        id: "p95",
        label: "p95",
        values: [3.1, 2.9, 3.4, 4.2, 3.6, 4.8, 5.1, 4.4, 3.8, 3.3, 3.0, 2.8],
      },
    ],
    format: (n) => `${+n.toFixed(1)}s`,
    total: (s) => `${s[1].values.at(-1)}s`,
  },
  area: {
    title: "Tokens per day",
    subtitle: "Input and output · October",
    labels: ["Oct 1", "Oct 5", "Oct 9", "Oct 13", "Oct 17", "Oct 21", "Oct 25", "Oct 29"],
    series: [
      {
        id: "in",
        label: "Input",
        values: [8.2, 9.1, 8.8, 11.4, 12.9, 12.1, 14.6, 15.2].map((v) => v * 1e6),
      },
      {
        id: "out",
        label: "Output",
        values: [1.9, 2.2, 2.1, 2.6, 3.1, 2.9, 3.4, 3.8].map((v) => v * 1e6),
      },
    ],
    total: (s) => `${(sum(s.flatMap((x) => x.values)) / 1e6).toFixed(1)}M`,
  },
  donut: {
    title: "Revenue by plan",
    subtitle: "October MRR",
    labels: ["Oct"],
    series: [
      { id: "team", label: "Team", values: [48_200] },
      { id: "pro", label: "Pro", values: [31_400] },
      { id: "ent", label: "Enterprise", values: [62_900] },
      { id: "hobby", label: "Hobby", values: [6100] },
    ],
    format: money,
    total: (s) => money(sum(s.flatMap((x) => x.values))),
  },
};

/** `datasets` is total over `ChartType`, so key membership validates the type. */
const isChartType = (key: string): key is ChartType => key in datasets;

/** Keeps a Latin name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

type Translation = {
  title: string;
  subtitle: string;
  /** Series labels by id. */
  series?: Record<string, string>;
};

/** Model and plan names stay Latin; Hebrew and Arabic show the RTL layout. */
const copy: Record<
  Exclude<DemoLocale, "en">,
  {
    intl: string;
    sets: Record<ChartType, Translation>;
    labels: Partial<ChartCardLabels>;
  }
> = {
  he: {
    intl: "he-IL",
    sets: {
      bar: {
        title: "הרשמות שבועיות",
        subtitle: "עצמאי מול מכירות · 8 השבועות האחרונים",
        series: { self: "הרשמה עצמאית", sales: "דרך מכירות" },
      },
      line: {
        title: "זמן תגובה",
        subtitle: `${ltr("opus-5.5")} · היום · ${ltr("p95")} אחרון`,
      },
      area: {
        title: "טוקנים ביום",
        subtitle: "קלט ופלט · אוקטובר",
        series: { in: "קלט", out: "פלט" },
      },
      donut: { title: "הכנסות לפי תוכנית", subtitle: `${ltr("MRR")} באוקטובר` },
    },
    labels: {
      loading: "טוען תרשים",
      series: "סדרות",
      label: "תווית",
      total: "סה״כ",
      instructions: (title) => `${title}. אפשר לעבור בין הערכים עם מקשי החיצים.`,
      summary: (type, series, from, to) =>
        `תרשים ${{ bar: "עמודות", line: "קו", area: "שטח", donut: "טבעת" }[type]} של ${series.join(", ")} מ־${from} עד ${to}`,
    },
  },
  ar: {
    intl: "ar",
    sets: {
      bar: {
        title: "التسجيلات الأسبوعية",
        subtitle: "ذاتي مقابل المبيعات · آخر 8 أسابيع",
        series: { self: "تسجيل ذاتي", sales: "عبر المبيعات" },
      },
      line: {
        title: "زمن الاستجابة",
        subtitle: `${ltr("opus-5.5")} · اليوم · آخر ${ltr("p95")}`,
      },
      area: {
        title: "الرموز يوميًا",
        subtitle: "الإدخال والإخراج · أكتوبر",
        series: { in: "الإدخال", out: "الإخراج" },
      },
      donut: { title: "الإيرادات حسب الخطة", subtitle: `${ltr("MRR")} لشهر أكتوبر` },
    },
    labels: {
      loading: "جارٍ تحميل المخطط",
      series: "السلاسل",
      label: "التسمية",
      total: "الإجمالي",
      instructions: (title) => `${title}. استخدم مفاتيح الأسهم لقراءة القيم.`,
      summary: (type, series, from, to) =>
        `مخطط ${{ bar: "أعمدة", line: "خطي", area: "مساحي", donut: "حلقي" }[type]} لـ${series.join("، ")} من ${from} إلى ${to}`,
    },
  },
};

/** Day labels from the English ones ("Sep 8"), in the demo's language. */
const localDays = (labels: Array<string>, intl: string) =>
  labels.map((label) =>
    new Date(`${label}, 2026 12:00`).toLocaleDateString(intl, {
      month: "short",
      day: "numeric",
    }),
  );

// The data refreshes once so the chart shows how it animates between values.
const refresh = (type: ChartType): Array<MockStep<Array<ChartSeries>>> => [
  {
    delay: 2600,
    apply: (series) =>
      series.map((s, i) => ({
        ...s,
        values: s.values.map((v, j) =>
          type === "bar" && j === s.values.length - 1
            ? Math.round(v * 1.35)
            : i === 0
              ? v * 1.04
              : v,
        ),
      })),
  },
];

export default function ChartCardDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <ChartCardSkeletonDemo {...props} />;
  }
  return <ChartCardLiveDemo {...props} />;
}

function ChartCardSkeletonDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const set = datasets.bar;
  const text = locale === "en" ? null : copy[locale];
  const local = text?.sets.bar;

  return (
    <ChartCard
      type="bar"
      title={local?.title ?? set.title}
      subtitle={local?.subtitle ?? set.subtitle}
      total="0"
      labels={text?.labels}
      data={null}
      loading
      skeleton={{ count: 2 }}
    />
  );
}

function ChartCardLiveDemo({
  variant = "Bar",
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const lower = variant.toLowerCase();
  const type: ChartType = isChartType(lower) ? lower : "bar";
  const set = datasets[type];
  const { state } = useMockRun<Array<ChartSeries>>(set.series, refresh(type), {
    autoplay,
  });
  const text = locale === "en" ? null : copy[locale];
  const local = text?.sets[type];

  return (
    <ChartCard
      type={type}
      title={local?.title ?? set.title}
      subtitle={local?.subtitle ?? set.subtitle}
      total={set.total(state)}
      format={set.format}
      partialLast={set.partialLast}
      labels={text?.labels}
      data={{
        labels:
          text && (type === "bar" || type === "area")
            ? localDays(set.labels, text.intl)
            : set.labels,
        series: state.map((s) => ({ ...s, label: local?.series?.[s.id] ?? s.label })),
      }}
    />
  );
}
