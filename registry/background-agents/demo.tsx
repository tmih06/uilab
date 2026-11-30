"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { BackgroundAgents } from "./background-agents";
import type { BackgroundAgent } from "./background-agents";

type State = Array<BackgroundAgent>;

/** Keeps a Latin path, file name or license in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

type Copy = {
  agents: Record<"licenses" | "og" | "invoices" | "docs", { name: string; task: string }>;
  /** Ticker lines, in script order. */
  actions: {
    licenses: [string, string, string, string, string, string];
    og: [string, string, string, string, string];
    invoices: string;
    docs: [string, string, string, string];
  };
  paused: string;
  cancelled: string;
  reviewed: string;
};

/** The same four agents in each demo language; Arabic shows the RTL layout. */
const copy: Record<DemoLocale, Copy> = {
  en: {
    agents: {
      licenses: {
        name: "License audit",
        task: "Check every npm dependency against the allowed-license list",
      },
      og: { name: "OG images", task: "Generate social cards for 40 blog posts" },
      invoices: {
        name: "Invoice backfill",
        task: "Regenerate PDFs for March invoices with the new tax line",
      },
      docs: {
        name: "Docs in Japanese",
        task: "Translate the getting-started guide and API reference",
      },
    },
    actions: {
      licenses: [
        "Reading node_modules/sharp/package.json",
        "sharp — Apache-2.0 · allowed",
        "Flagged caniuse-lite — CC-BY-4.0",
        "Reading node_modules/@img/…",
        "Writing licenses.csv",
        "412 packages · 1 needs legal review",
      ],
      og: [
        "Rendered 24 of 40 · /blog/edge-caching",
        "Rendered 27 of 40 · /blog/rsc-patterns",
        "Rendered 32 of 40 · /blog/vector-search",
        "Rendered 37 of 40 · /blog/zero-downtime",
        "40 images in public/og · 3.1 MB",
      ],
      invoices: "3 invoices have no VAT ID — needs a decision",
      docs: [
        "Waits for a free worker",
        "Splitting 18 pages into chunks",
        "Translating getting-started.mdx",
        "Translating api/authentication.mdx",
      ],
    },
    paused: "Paused by you",
    cancelled: "Cancelled by you",
    reviewed: "Skipping invoices without a VAT ID",
  },
  ar: {
    agents: {
      licenses: {
        name: "تدقيق التراخيص",
        task: "مطابقة كل اعتمادية npm مع قائمة التراخيص المسموح بها",
      },
      og: { name: "صور OG", task: "إنشاء بطاقات مشاركة لـ 40 مقالًا في المدونة" },
      invoices: {
        name: "استكمال الفواتير",
        task: "إعادة إنشاء ملفات PDF لفواتير مارس مع بند الضريبة الجديد",
      },
      docs: {
        name: "التوثيق باليابانية",
        task: "ترجمة دليل البدء ومرجع الـ API",
      },
    },
    actions: {
      licenses: [
        `قراءة ${ltr("node_modules/sharp/package.json")}`,
        `${ltr("sharp — Apache-2.0")} · مسموح`,
        `تم التنبيه: ${ltr("caniuse-lite — CC-BY-4.0")}`,
        `قراءة ${ltr("node_modules/@img/…")}`,
        `كتابة ${ltr("licenses.csv")}`,
        "412 حزمة · واحدة تحتاج إلى مراجعة قانونية",
      ],
      og: [
        `أُنشئت 24 من 40 · ${ltr("/blog/edge-caching")}`,
        `أُنشئت 27 من 40 · ${ltr("/blog/rsc-patterns")}`,
        `أُنشئت 32 من 40 · ${ltr("/blog/vector-search")}`,
        `أُنشئت 37 من 40 · ${ltr("/blog/zero-downtime")}`,
        `40 صورة في ${ltr("public/og")} · ${ltr("3.1 MB")}`,
      ],
      invoices: "3 فواتير بلا رقم ضريبي — يلزم قرار",
      docs: [
        "في انتظار عامل متاح",
        "تقسيم 18 صفحة إلى أجزاء",
        `ترجمة ${ltr("getting-started.mdx")}`,
        `ترجمة ${ltr("api/authentication.mdx")}`,
      ],
    },
    paused: "أوقفته مؤقتًا",
    cancelled: "ألغيته",
    reviewed: "تخطي الفواتير التي بلا رقم ضريبي",
  },
};

function initial({ agents, actions }: Copy): State {
  return [
    {
      id: "licenses",
      ...agents.licenses,
      status: "running",
      progress: 0.34,
      action: actions.licenses[0],
      elapsedMs: 74_000,
    },
    {
      id: "og",
      ...agents.og,
      status: "running",
      progress: 0.6,
      action: actions.og[0],
      elapsedMs: 211_000,
    },
    {
      id: "invoices",
      ...agents.invoices,
      status: "waiting",
      progress: 0.48,
      action: actions.invoices,
      elapsedMs: 166_000,
    },
    {
      id: "docs-ja",
      ...agents.docs,
      status: "queued",
      progress: 0,
      action: actions.docs[0],
      elapsedMs: 0,
    },
  ];
}

/** Patches an agent unless the viewer paused or cancelled it. */
const step = (
  delay: number,
  id: string,
  patch: Partial<BackgroundAgent>,
): MockStep<State> => ({
  delay,
  apply: (s) =>
    s.map((a) =>
      a.id === id && (a.status === "running" || a.status === "queued")
        ? { ...a, ...patch, elapsedMs: a.elapsedMs + delay }
        : a,
    ),
});

function script({ actions: { licenses, og, docs } }: Copy): Array<MockStep<State>> {
  return [
    step(900, "og", { progress: 0.68, action: og[1] }),
    step(800, "licenses", { progress: 0.45, action: licenses[1] }),
    step(1000, "og", { progress: 0.79, action: og[2] }),
    step(900, "licenses", { progress: 0.58, action: licenses[2] }),
    step(1000, "og", { progress: 0.93, action: og[3] }),
    step(900, "licenses", { progress: 0.71, action: licenses[3] }),
    step(900, "og", { progress: 1, status: "done", action: og[4] }),
    step(600, "docs-ja", { status: "running", progress: 0.06, action: docs[1] }),
    step(1000, "licenses", { progress: 0.86, action: licenses[4] }),
    step(900, "docs-ja", { progress: 0.19, action: docs[2] }),
    step(1000, "licenses", { progress: 1, status: "done", action: licenses[5] }),
    step(900, "docs-ja", { progress: 0.33, action: docs[3] }),
  ];
}

export default function BackgroundAgentsDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <BackgroundAgentsSkeletonDemo />;
  }
  return <BackgroundAgentsLiveDemo {...props} />;
}

function BackgroundAgentsSkeletonDemo() {
  return <BackgroundAgents data={null} loading skeleton={{ count: 4 }} layout="grid" />;
}

function BackgroundAgentsLiveDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const { state, setState } = useMockRun<State>(initial(text), script(text), {
    autoplay,
  });
  const set = (id: string, patch: Partial<BackgroundAgent>) =>
    setState((s) => s.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  return (
    <BackgroundAgents
      data={state}
      layout={variant === "Dock" ? "dock" : "grid"}
      className={variant === "Dock" ? "max-w-md" : undefined}
      onPause={(a) => set(a.id, { status: "paused", action: text.paused })}
      onResume={(a) => set(a.id, { status: "running" })}
      onCancel={(a) => set(a.id, { status: "cancelled", action: text.cancelled })}
      onReview={(a) => set(a.id, { status: "running", action: text.reviewed })}
      onOpen={() => {}}
    />
  );
}
