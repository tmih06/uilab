"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { CodeBlock, HtmlCodeBlock } from "./code-block";
import type { CodeBlockLabels, HtmlCodeBlockLabels } from "./code-block";

/** Only the chrome is translated; code stays as written. */
const labels: Record<DemoLocale, Partial<CodeBlockLabels> | undefined> = {
  en: undefined,
  he: {
    code: "קוד",
    wrap: "גלישת שורות",
    unwrap: "ביטול גלישת שורות",
    copy: "העתקת הקוד",
    copied: "הועתק",
    copiedStatus: "הקוד הועתק",
    showAll: (lines) => `הצגת כל ${lines} השורות`,
    collapse: "כיווץ",
  },
  ar: {
    code: "الشيفرة",
    wrap: "التفاف الأسطر",
    unwrap: "إيقاف التفاف الأسطر",
    copy: "نسخ الشيفرة",
    copied: "تم النسخ",
    copiedStatus: "تم نسخ الشيفرة",
    showAll: (lines) => `عرض كل الأسطر (${lines})`,
    collapse: "طيّ",
  },
};

const htmlLabels: Record<DemoLocale, Partial<HtmlCodeBlockLabels> | undefined> = {
  en: undefined,
  he: { code: "קוד", loading: "הקוד נטען", copy: "העתקת הקוד", copied: "הועתק" },
  ar: {
    code: "الشيفرة",
    loading: "يجري تحميل الشيفرة",
    copy: "نسخ الشيفرة",
    copied: "تم النسخ",
  },
};

const short = `import { createCache } from "./cache";

// Resized images are keyed by content hash, so a changed file always misses.
export async function resize(src: string, width: number) {
  const key = await hash(src, width);
  const hit = await cache.get(key);
  if (hit) return hit;
  return cache.set(key, await sharp(src).resize(width).toBuffer());
}`;

const long = Array.from(
  { length: 6 },
  (_, i) => `export const route${i} = defineRoute({
  path: "/blog/post-${i + 1}",
  image: { width: ${640 + i * 160}, format: "avif" },
  revalidate: ${(i + 1) * 60},
});
`,
).join("\n");

const metaCode = `import { highlight } from "./highlight";

// Prerendered once per page, themed by CSS variables.
const html = await highlight(source, "tsx");

<HtmlCodeBlock code={source} html={html} title="lib/highlight.ts" />`;

/*
 * Real Shiki output for `metaCode` (`themes` plus `defaultColor: false`), frozen
 * so the demo prerenders without a highlighter. Token colors travel as
 * `--shiki-light`/`--shiki-dark` variables; the block resolves them per theme.
 * Regenerate with: shiki.codeToHtml(metaCode, { lang: "tsx", themes, defaultColor: false }).
 * Line breaks inside the pre are significant — keep the markup at column 0.
 */
const metaHtml = `<pre class="shiki shiki-themes github-light-default github-dark-default" style="--shiki-light:#1f2328;--shiki-dark:#e6edf3;--shiki-light-bg:#ffffff;--shiki-dark-bg:#0d1117" tabindex="0"><code><span class="line"><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">import</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3"> { highlight } </span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">from</span><span style="--shiki-light:#0A3069;--shiki-dark:#A5D6FF"> "./highlight"</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">;</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6E7781;--shiki-dark:#8B949E">// Prerendered once per page, themed by CSS variables.</span></span>
<span class="line"><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">const</span><span style="--shiki-light:#0550AE;--shiki-dark:#79C0FF"> html</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72"> =</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72"> await</span><span style="--shiki-light:#8250DF;--shiki-dark:#D2A8FF"> highlight</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">(source, </span><span style="--shiki-light:#0A3069;--shiki-dark:#A5D6FF">"tsx"</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">);</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">&#x3C;</span><span style="--shiki-light:#116329;--shiki-dark:#7EE787">HtmlCodeBlock</span><span style="--shiki-light:#0550AE;--shiki-dark:#79C0FF"> code</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">={</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">source</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">}</span><span style="--shiki-light:#0550AE;--shiki-dark:#79C0FF"> html</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">={</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3">html</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">}</span><span style="--shiki-light:#0550AE;--shiki-dark:#79C0FF"> title</span><span style="--shiki-light:#CF222E;--shiki-dark:#FF7B72">=</span><span style="--shiki-light:#0A3069;--shiki-dark:#A5D6FF">"lib/highlight.ts"</span><span style="--shiki-light:#1F2328;--shiki-dark:#E6EDF3"> /></span></span></code></pre>`;

export default function CodeBlockDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  if (variant === "Highlighted") {
    return (
      <HtmlCodeBlock
        className="max-w-xl"
        code={metaCode}
        html={metaHtml}
        title="lib/highlight.ts"
        lang="tsx"
        labels={htmlLabels[locale]}
      />
    );
  }
  if (variant === "Loading") {
    return (
      <HtmlCodeBlock
        className="max-w-xl"
        code=""
        loading
        title="registry/code-block/code-block.tsx"
        maxHeight={560}
        labels={htmlLabels[locale]}
      />
    );
  }
  if (variant === "Long") {
    return (
      <CodeBlock
        className="max-w-xl"
        data={{
          code: `// Generated by pressd routes\n${long}`,
          language: "ts",
          filename: "routes.gen.ts",
        }}
        collapseAfter={12}
        labels={labels[locale]}
      />
    );
  }
  return (
    <CodeBlock
      className="max-w-xl"
      data={{
        code: short,
        language: "ts",
        filename: "src/site/images.ts",
        highlight: [5, 6, 7],
      }}
      labels={labels[locale]}
    />
  );
}
