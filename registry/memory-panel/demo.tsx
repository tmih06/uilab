"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { MemoryPanel } from "./memory-panel";
import type { Memory } from "./memory-panel";

/** Keeps a Latin name, path or code in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

type Copy = {
  memories: [string, string, string, string];
  sources: [string, string, string, string];
  added: string;
  addedSource: string;
  edited: string;
  editedSource: string;
};

/** The same memories in each demo language; Arabic shows the RTL layout. */
const copy: Record<DemoLocale, Copy> = {
  en: {
    memories: [
      "Uses pnpm, never npm or yarn, in every repo.",
      "Run the e2e suite in every shipped locale before calling i18n work done.",
      "Product names stay in English; the glossary in docs/glossary.md wins over MT.",
      "Working on feat/onboarding-de for this session.",
    ],
    sources: [
      "from chat · 3w ago",
      "from a correction · 4d ago",
      "from docs/glossary.md · 2d ago",
      "from git · just now",
    ],
    added: "Prefers PRs opened as drafts until CI is green.",
    addedSource: "from chat · just now",
    edited: "Run the e2e suite in de-DE and ja-JP before calling i18n work done.",
    editedSource: "edited · just now",
  },
  ar: {
    memories: [
      `يستخدم ${ltr("pnpm")} في كل مستودع، ولا يستخدم ${ltr("npm")} أو ${ltr("yarn")} أبدًا.`,
      "شغّل اختبارات e2e بكل لغة منشورة قبل اعتبار عمل الترجمة منتهيًا.",
      `تبقى أسماء المنتجات بالإنجليزية؛ والمسرد في ${ltr("docs/glossary.md")} مقدَّم على الترجمة الآلية.`,
      `العمل في هذه الجلسة على ${ltr("feat/onboarding-de")}.`,
    ],
    sources: [
      "من المحادثة · قبل 3 أسابيع",
      "من تصحيح · قبل 4 أيام",
      `من ${ltr("docs/glossary.md")} · قبل يومين`,
      `من ${ltr("git")} · الآن`,
    ],
    added: `يفضّل فتح طلبات الدمج كمسودات حتى ينجح ${ltr("CI")}.`,
    addedSource: "من المحادثة · الآن",
    edited: `شغّل اختبارات e2e بلغتَي ${ltr("de-DE")} و${ltr("ja-JP")} قبل اعتبار عمل الترجمة منتهيًا.`,
    editedSource: "عُدّل · الآن",
  },
};

const memories = (t: Copy): Array<Memory> => [
  { id: "pnpm", text: t.memories[0], scope: "user", source: t.sources[0], pinned: true },
  { id: "tests", text: t.memories[1], scope: "project", source: t.sources[1] },
  { id: "glossary", text: t.memories[2], scope: "project", source: t.sources[2] },
  { id: "branch", text: t.memories[3], scope: "session", source: t.sources[3] },
];

const script = (t: Copy): Array<MockStep<Array<Memory>>> => [
  wait(1400),
  {
    delay: 0,
    apply: (s) => [
      { id: "tz", text: t.added, scope: "user", source: t.addedSource, isNew: true },
      ...s,
    ],
  },
  wait(2200),
  {
    delay: 0,
    apply: (s) =>
      s.map((m) =>
        m.id === "tests" ? { ...m, text: t.edited, source: t.editedSource } : m,
      ),
  },
];

export default function MemoryPanelDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <MemoryPanelSkeletonDemo />;
  }
  return <MemoryPanelLiveDemo {...props} />;
}

function MemoryPanelSkeletonDemo() {
  return <MemoryPanel data={null} loading skeleton={{ count: 4 }} variant="panel" />;
}

function MemoryPanelLiveDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const t = copy[locale];
  const { state, setState } = useMockRun<Array<Memory>>(memories(t), script(t), {
    autoplay,
  });

  return (
    <MemoryPanel
      data={state}
      variant={variant === "Compact" ? "compact" : "panel"}
      onEdit={(memory, text) =>
        setState((s) =>
          s.map((m) => (m.id === memory.id ? { ...m, text, source: t.editedSource } : m)),
        )
      }
      onForget={(memory) => setState((s) => s.filter((m) => m.id !== memory.id))}
    />
  );
}
