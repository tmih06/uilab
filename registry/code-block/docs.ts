import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { CodeBlock, HtmlCodeBlock } from "@/components/ui/code-block";

export function AnswerCode({ block }: { block: { code: string; lang: string; file?: string } }) {
  return (
    <CodeBlock
      data={{ code: block.code, language: block.lang as "ts", filename: block.file }}
      collapseAfter={16}
      onCopy={() => analytics.track("code_copied")}
    />
  );
}

// Pass null while a stored snippet is in flight; keep stale data and set loading
// when refetching so the skeleton keeps the filled footprint.
export function SnippetState({ query }: { query: SnippetQuery }) {
  return (
    <CodeBlock
      data={query.data ? toCodeBlock(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 12 }}
    />
  );
}

// Documentation code, highlighted ahead of time — the block ships no tokenizer.
// Prerender with dual themes and defaultColor off so colors follow the theme:
//   shiki.codeToHtml(source, { lang: "tsx", defaultColor: false,
//     themes: { light: "github-light-default", dark: "github-dark-default" } })

export function InstallStep({ source, html }: { source: string; html: string }) {
  return <HtmlCodeBlock code={source} html={html} title="terminal" lang="bash" />;
}

// Embedded in another surface, still fetching: bare drops the shell.
<HtmlCodeBlock bare loading={!source} code={source?.code ?? ""} html={source?.html}
  title="registry/code-block/code-block.tsx" maxHeight={560} />`,
  props: [
    {
      name: "data",
      type: "CodeBlockData | null",
      required: true,
      description:
        "The code, its language, an optional filename and lines to highlight. Pass null while the first payload loads.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Forces the skeleton while refetching; with stale data the filled block stays in place as the skeleton's footprint.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      default: "{ count: 9 }",
      description:
        "Shape hints for the loading state — count is the number of code line placeholders.",
    },
    {
      name: "collapseAfter",
      type: "number",
      default: "14",
      description:
        "Longer code collapses to this many lines behind a “Show all N lines” control.",
    },
    {
      name: "showLineNumbers",
      type: "boolean",
      default: "true",
      description: "Line numbers in a sticky gutter.",
    },
    {
      name: "defaultWrap",
      type: "boolean",
      default: "false",
      description: "Start with soft wrap on; the header toggle switches it.",
    },
    {
      name: "onCopy",
      type: "(code: string) => void",
      description: "Called after the code is copied to the clipboard.",
    },
    {
      name: "labels",
      type: "Partial<CodeBlockLabels>",
      description:
        'Your own UI strings (loading, wrap, copy, show all, collapse and screen-reader text), for translating. Under `dir="rtl"` the header mirrors and the code stays left to right.',
    },
    { name: "className", type: "string", description: "Extra classes for the shell." },
    {
      name: "HtmlCodeBlock.code",
      type: "string",
      required: true,
      description: "The raw source, copied to the clipboard.",
    },
    {
      name: "HtmlCodeBlock.html",
      type: "string",
      description:
        "Trusted Shiki HTML prerendered with dual `themes` and `defaultColor: false`; light and dark follow the active theme, including a nested `.light`/`.dark` subtree. Rendered as-is — never pass untrusted markup. Without it the code shows unhighlighted.",
    },
    {
      name: "HtmlCodeBlock.title",
      type: "string",
      description: "Mono muted label over the code, usually a filename.",
    },
    {
      name: "HtmlCodeBlock.lang",
      type: "string",
      description:
        "Language of the code; names the block for screen readers when no title does.",
    },
    {
      name: "HtmlCodeBlock.bare",
      type: "boolean",
      default: "false",
      description:
        "Drops the outer shell but keeps the header, copy control and code — for embedding in another surface, such as a source tab.",
    },
    {
      name: "HtmlCodeBlock.loading",
      type: "boolean",
      default: "false",
      description: "Shows skeleton rows of varied width in place of the code.",
    },
    {
      name: "HtmlCodeBlock.maxHeight",
      type: "number | string",
      description: "Caps the code height (px for a number); longer code scrolls.",
    },
    {
      name: "HtmlCodeBlock.labels",
      type: "Partial<HtmlCodeBlockLabels>",
      description: "UI strings (code, loading, copy, copied), for translating.",
    },
  ],
  types: `type CodeLanguage = "ts" | "tsx" | "js" | "json" | "bash" | "python" | "text";

type CodeBlockData = {
  code: string;
  language?: CodeLanguage; // drives the built-in tokenizer
  filename?: string;
  highlight?: number[];    // 1-based line numbers
};

// HtmlCodeBlock is the documentation counterpart: highlighting happens ahead of
// time (build or server), token colors arrive as --shiki-light/--shiki-dark
// variables and the block owns the CSS that resolves them per theme.`,
};
