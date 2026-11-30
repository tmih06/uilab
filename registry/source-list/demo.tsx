"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { SourceList } from "./source-list";
import type { Source } from "./source-list";

/** Keeps a header name or path in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

const SOURCES = [
  {
    id: "edge",
    url: "https://developers.cloudflare.com/cache/concepts/default-cache-behavior/",
    month: 8,
  },
  { id: "next", url: "https://nextjs.org/docs/app/guides/static-exports", month: 9 },
  {
    id: "web",
    url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control",
    month: 7,
  },
  {
    id: "edge2",
    url: "https://developers.cloudflare.com/workers/static-assets/headers/",
    month: 6,
  },
];

/** The same answer and sources in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    locale: string;
    /** Title and snippet per source, in `SOURCES` order. */
    sources: Array<[string, string]>;
    text: string;
    claims: [string, string, string];
  }
> = {
  en: {
    locale: "en-US",
    sources: [
      [
        "Caching static assets at the edge",
        "Static files are cached by default based on file extension; HTML is not cached unless a rule says so.",
      ],
      [
        "Static exports",
        "Route Handlers render a static response at build time when marked force-static.",
      ],
      [
        "Cache-Control: immutable",
        "Indicates that the response will not be updated while it's fresh, so browsers skip revalidation.",
      ],
      [
        "Custom headers for static assets",
        "A _headers file in the assets directory attaches headers to matching paths.",
      ],
    ],
    text: "Hashed build files can be cached for a year with immutable [3] because their names change on every deploy [2]. Cloudflare caches them by extension out of the box [1], and a _headers file sets the long Cache-Control for /_next/static/* [4, 1]. HTML stays uncached so new deploys show up at once [1].",
    claims: [
      "Hashed files can be cached for a year",
      "Cached by extension by default",
      "_headers sets Cache-Control",
    ],
  },
  ar: {
    locale: "ar",
    sources: [
      [
        "التخزين المؤقت للملفات الثابتة على الحافة",
        "تُخزَّن الملفات الثابتة مؤقتًا افتراضيًا حسب امتداد الملف؛ ولا يُخزَّن HTML ما لم تنص قاعدة على ذلك.",
      ],
      [
        "التصدير الثابت",
        "تُنتج Route Handlers استجابة ثابتة وقت البناء عند وسمها بـ force-static.",
      ],
      [
        ltr("Cache-Control: immutable"),
        "يشير إلى أن الاستجابة لن تتغير ما دامت حديثة، فيتخطى المتصفح إعادة التحقق.",
      ],
      [
        "ترويسات مخصصة للملفات الثابتة",
        `يضيف ملف ${ltr("_headers")} في مجلد الأصول ترويسات إلى المسارات المطابقة.`,
      ],
    ],
    text: `يمكن تخزين ملفات البناء ذات البصمة لمدة عام مع immutable [3] لأن أسماءها تتغير مع كل نشر [2]. يخزّنها Cloudflare حسب الامتداد افتراضيًا [1]، ويضبط ملف ${ltr("_headers")} قيمة Cache-Control طويلة للمسار ${ltr("/_next/static/*")} [4, 1]. أما HTML فلا يُخزَّن، فتظهر الإصدارات الجديدة فورًا [1].`,
    claims: [
      "الملفات ذات البصمة تُخزَّن لعام",
      "التخزين حسب الامتداد افتراضيًا",
      `${ltr("_headers")} يضبط Cache-Control`,
    ],
  },
};

export default function SourceListDemo(props: { variant?: string; locale?: DemoLocale }) {
  if (props.variant === "Skeleton") {
    return <SourceListSkeletonDemo />;
  }
  return <SourceListLiveDemo {...props} />;
}

function SourceListSkeletonDemo() {
  return <SourceList variant="panel" data={null} loading skeleton={{ count: 4 }} />;
}

function SourceListLiveDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const sources: Array<Source> = SOURCES.map((s, i) => ({
    id: s.id,
    url: s.url,
    title: text.sources[i][0],
    snippet: text.sources[i][1],
    date: new Date(2026, s.month).toLocaleDateString(text.locale, {
      month: "short",
      year: "numeric",
    }),
  }));

  if (variant === "Panel") {
    return (
      <SourceList
        variant="panel"
        data={{
          sources,
          claims: [
            { id: "c1", text: text.claims[0], sourceIds: ["web", "next"] },
            { id: "c2", text: text.claims[1], sourceIds: ["edge"] },
            { id: "c3", text: text.claims[2], sourceIds: ["edge2", "edge"] },
          ],
        }}
      />
    );
  }
  return <SourceList data={{ sources, text: text.text }} />;
}
