// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Check, Copy, TextAlignLeft } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CopyButton, IconButton } from "@/components/ui/action-button";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Tag } from "@/components/ui/status-pill";
import { Panel, Shell } from "@/components/ui/surface";
import { enter, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type CodeLanguage = "ts" | "tsx" | "js" | "json" | "bash" | "python" | "text";

export type CodeBlockData = {
  code: string;
  language?: CodeLanguage;
  filename?: string;
  /** 1-based line numbers to highlight. */
  highlight?: Array<number>;
};

export type CodeBlockProps = {
  data: CodeBlockData;
  /** Long code collapses to this many lines with a "Show all" control. */
  collapseAfter?: number;
  showLineNumbers?: boolean;
  defaultWrap?: boolean;
  onCopy?: (code: string) => void;
  /** Only the code panel, without the shell and header — for embedding in another shell. */
  bare?: boolean;
  /** UI strings, for translating. The code itself always reads left to right. */
  labels?: Partial<CodeBlockLabels>;
  className?: string;
};

export type CodeBlockLabels = {
  /** Screen-reader name of a block without a filename. */
  code: string;
  wrap: string;
  unwrap: string;
  copy: string;
  copied: string;
  /** Announced to screen readers after copying. */
  copiedStatus: string;
  showAll: (lines: number) => string;
  collapse: string;
};

const defaultLabels: CodeBlockLabels = {
  code: "Code",
  wrap: "Wrap lines",
  unwrap: "Disable line wrap",
  copy: "Copy code",
  copied: "Copied",
  copiedStatus: "Code copied",
  showAll: (lines) => `Show all ${lines} lines`,
  collapse: "Collapse",
};

type TokenKind = "keyword" | "string" | "comment" | "number" | "plain" | "property";

const tokenClass: Record<TokenKind, string> = {
  keyword: "text-[#a626a4] dark:text-[#ff7ab2]",
  string: "text-[#1a7f37] dark:text-[#7ee787]",
  comment: "text-muted-foreground italic",
  number: "text-[#b45309] dark:text-[#ffb757]",
  property: "text-[#0550ae] dark:text-[#79c0ff]",
  plain: "",
};

const keywords = {
  js: "const let var function return if else for while import from export default async await new class extends try catch throw type interface true false null undefined of in typeof".split(
    " ",
  ),
  python:
    "def return if elif else for while import from as class try except raise with lambda None True False and or not in is pass yield async await".split(
      " ",
    ),
  bash: "if then else fi for do done case esac function export echo cd sudo".split(" "),
  json: ["true", "false", "null"],
} satisfies Record<string, Array<string>>;

// Small, line-based tokenizer: good enough for snippets in chat answers.
function tokenize(
  line: string,
  language: CodeLanguage,
): Array<{ kind: TokenKind; text: string }> {
  if (language === "text") {
    return [{ kind: "plain", text: line }];
  }
  const family =
    language === "python"
      ? "python"
      : language === "bash"
        ? "bash"
        : language === "json"
          ? "json"
          : "js";
  const comment = family === "python" || family === "bash" ? "#" : "//";
  const words = new Set(keywords[family]);
  const pattern = new RegExp(
    `(${comment === "#" ? "#.*" : String.raw`\/\/.*`})|("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`[^\`]*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_$][\\w$]*)`,
    "g",
  );
  const out: Array<{ kind: TokenKind; text: string }> = [];
  let last = 0;
  for (const m of line.matchAll(pattern)) {
    const index = m.index ?? 0;
    if (index > last) {
      out.push({ kind: "plain", text: line.slice(last, index) });
    }
    const [text, isComment, isString, isNumber, word] = m;
    let kind: TokenKind = "plain";
    if (isComment) {
      kind = "comment";
    } else if (isString) {
      kind =
        family === "json" &&
        line
          .slice(index + text.length)
          .trimStart()
          .startsWith(":")
          ? "property"
          : "string";
    } else if (isNumber) {
      kind = "number";
    } else if (word && words.has(word)) {
      kind = "keyword";
    }
    out.push({ kind, text });
    last = index + text.length;
  }
  if (last < line.length) {
    out.push({ kind: "plain", text: line.slice(last) });
  }
  return out;
}

export function CodeBlock({
  data,
  collapseAfter = 14,
  showLineNumbers = true,
  defaultWrap = false,
  onCopy,
  bare = false,
  labels: labelOverrides,
  className,
}: CodeBlockProps) {
  const labels = useLabels("code-block", defaultLabels, labelOverrides);
  const { code, language = "text", filename, highlight = [] } = data;
  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const tokens = useMemo(
    () => lines.map((l) => tokenize(l, language)),
    [lines, language],
  );
  // Until the reader picks, long lines wrap whenever the block is narrow.
  const [userWrap, setUserWrap] = useState<boolean | null>(null);
  const [narrow, setNarrow] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) =>
      setNarrow(entry.contentRect.width < 480),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const wrap = userWrap ?? (defaultWrap || narrow);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  const collapsible = lines.length > collapseAfter + 2;
  const visible = collapsible && !expanded ? lines.slice(0, collapseAfter) : lines;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard access can be denied; copying is best-effort.
    }
    onCopy?.(code);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <MotionConfig reducedMotion="user">
      <Frame bare={bare} className={className} label={filename ?? labels.code}>
        {!bare && (
          <div className="flex items-center gap-2 ps-3 pe-0.5 pt-0.5 pb-1.5">
            {filename && (
              <span dir="ltr" className="min-w-0 truncate font-mono text-[0.8125rem]">
                {filename}
              </span>
            )}
            <Tag>{language}</Tag>
            <span className="flex-1" />
            <IconButton
              icon={TextAlignLeft}
              label={wrap ? labels.unwrap : labels.wrap}
              aria-pressed={wrap}
              onClick={() => setUserWrap(!wrap)}
              className={cn(
                "rtl:[&_svg]:-scale-x-100",
                wrap && "bg-foreground/[0.08] text-foreground",
              )}
            />
            <IconButton
              icon={copied ? Check : Copy}
              iconWeight={copied ? "bold" : "fill"}
              label={copied ? labels.copied : labels.copy}
              onClick={() => {
                // Clipboard failures are caught inside `copy`; the click itself
                // stays synchronous, so the promise is intentionally floating.
                void copy();
              }}
            />
          </div>
        )}
        <Panel ref={panel} className="relative overflow-hidden">
          {/* Code reads left to right even inside a right-to-left page. */}
          <pre
            id={id}
            dir="ltr"
            className={cn(
              "overflow-x-auto py-3 font-mono text-[0.8125rem] leading-6",
              wrap ? "break-words whitespace-pre-wrap" : "whitespace-pre",
            )}
          >
            <code className={cn("block", !wrap && "min-w-max")}>
              {visible.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex pr-4",
                    wrap && "min-w-0",
                    highlight.includes(i + 1) ? "bg-brand/10" : "",
                  )}
                >
                  {showLineNumbers && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "sticky left-0 w-10 shrink-0 bg-surface-inset pr-3 text-right text-muted-foreground/60 select-none",
                        highlight.includes(i + 1) && "bg-transparent text-brand",
                      )}
                    >
                      {i + 1}
                    </span>
                  )}
                  <span className={cn(!showLineNumbers && "pl-4", wrap && "min-w-0")}>
                    {tokens[i].map((t, j) => (
                      <span key={j} className={tokenClass[t.kind]}>
                        {t.text}
                      </span>
                    ))}
                    {"\n"}
                  </span>
                </span>
              ))}
            </code>
          </pre>
          <AnimatePresence initial={false}>
            {collapsible && !expanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                className="absolute inset-x-0 bottom-0 flex h-24 items-end justify-center bg-gradient-to-t from-surface-inset via-surface-inset/80 to-transparent pb-3"
              >
                <button
                  type="button"
                  aria-controls={id}
                  aria-expanded={false}
                  onClick={() => setExpanded(true)}
                  className="h-8 rounded-full bg-surface-raised px-3.5 text-[0.8125rem] font-medium transition-[background-color,scale] duration-150 ease-out hover:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_7%)] active:scale-[0.97]"
                >
                  {labels.showAll(lines.length)}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>
        {collapsible && expanded && (
          <div className="flex justify-center pt-1.5">
            <button
              type="button"
              aria-controls={id}
              aria-expanded
              onClick={() => setExpanded(false)}
              className="h-7 rounded-full px-3 text-xs text-muted-foreground transition-[color,scale] duration-150 ease-out hover:text-foreground active:scale-[0.97]"
            >
              {labels.collapse}
            </button>
          </div>
        )}
        <p role="status" aria-live="polite" className="sr-only">
          {copied ? labels.copiedStatus : ""}
        </p>
      </Frame>
    </MotionConfig>
  );
}

function Frame({
  bare,
  label,
  className,
  children,
}: {
  bare: boolean;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return bare ? (
    <div className={className} aria-label={label} role="group">
      {children}
    </div>
  ) : (
    <Shell className={cn("max-w-2xl", className)} aria-label={label}>
      {children}
    </Shell>
  );
}

export type HtmlCodeBlockProps = {
  /** The raw source, copied to the clipboard. */
  code: string;
  /**
   * Trusted Shiki HTML, prerendered with dual `themes` and `defaultColor: false`
   * so token colors arrive as `--shiki-light`/`--shiki-dark` variables and follow
   * the active theme. Rendered as-is — never pass untrusted markup. Without it
   * the code shows unhighlighted.
   */
  html?: string;
  /** Mono muted label over the code, usually a filename. */
  title?: string;
  /** Language of the code; names the block for screen readers when no title does. */
  lang?: string;
  /** Drops the outer shell, keeping the header, copy control and code — for embedding in another surface. */
  bare?: boolean;
  /** Shows skeleton rows in place of the code. */
  loading?: boolean;
  /** Caps the code height (px for a number, any length for a string); longer code scrolls. */
  maxHeight?: number | string;
  /** UI strings, for translating. The code itself always reads left to right. */
  labels?: Partial<HtmlCodeBlockLabels>;
  className?: string;
};

export type HtmlCodeBlockLabels = {
  /** Screen-reader name of a block without a title or language. */
  code: string;
  /** Announced while the skeleton shows. */
  loading: string;
  copy: string;
  copied: string;
};

const defaultHtmlLabels: HtmlCodeBlockLabels = {
  code: "Code",
  loading: "Loading code",
  copy: "Copy code",
  copied: "Copied",
};

/*
 * Shiki dual-theme markup carries token colors as `--shiki-light`/`--shiki-dark`
 * variables — inline on the spans, or in generated classes when the output went
 * through a style-to-class transformer. These rules resolve them for the active
 * theme and lay out the pre, so the block owns its theme CSS instead of relying
 * on a global `.code` stylesheet. Light is the default; a `.dark` ancestor flips
 * to the dark variables unless a `.light` subtree nests in between, and the
 * mirroring `.light`-in-`.dark` case falls back to the light rule.
 */
const shikiTheme = cn(
  // The pre scrolls horizontally inside the panel; end padding clears the copy control.
  "[&_pre]:w-max [&_pre]:min-w-full [&_pre]:bg-transparent!",
  "[&_pre]:py-4 [&_pre]:ps-5 [&_pre]:pe-12",
  "[&_pre]:font-mono [&_pre]:text-[0.8125rem] [&_pre]:leading-[1.6]",
  "[&_.shiki]:text-(--shiki-light) [&_.shiki_span]:text-(--shiki-light)",
  "[.dark_&_.shiki:not(:where(.light_*))]:text-(--shiki-dark)",
  "[.dark_&_.shiki:not(:where(.light_*))_span]:text-(--shiki-dark)",
);

// Row widths of the loading skeleton, varied like real code lines.
const skeletonRows = [72, 54, 88, 40, 66, 80, 48];

/**
 * Documentation code block for prerendered Shiki HTML: a shell holding a mono
 * title row, a copy control floating top-end and the scrollable highlighted
 * code. Highlighting happens ahead of time (build or server), so the block
 * itself ships no tokenizer. `bare` drops the shell for embedding in another
 * surface, such as a source tab.
 */
export function HtmlCodeBlock({
  code,
  html,
  title,
  lang,
  bare = false,
  loading = false,
  maxHeight,
  labels: labelOverrides,
  className,
}: HtmlCodeBlockProps) {
  // react-doctor-disable-next-line react-doctor/no-spread-props-over-defaults-clobbers-with-undefined
  const labels = useLabels("code-block.html", defaultHtmlLabels, labelOverrides);
  const scroll = {
    dir: "ltr" as const,
    className: cn(shikiTheme, "overflow-auto"),
    style: maxHeight === null || maxHeight === undefined ? undefined : { maxHeight },
  };

  const body = loading ? (
    <SkeletonGroup
      label={labels.loading}
      className="flex flex-col gap-2.5 rounded-2xl bg-surface-inset p-5"
    >
      {skeletonRows.map((width) => (
        <Skeleton
          key={width}
          className="h-3 rounded-full"
          style={{ width: `${width}%` }}
        />
      ))}
    </SkeletonGroup>
  ) : html ? (
    <Panel {...scroll} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <Panel {...scroll}>
      <pre>
        <code>{code}</code>
      </pre>
    </Panel>
  );

  const frame = (
    <>
      {title && (
        <div className="flex h-9 items-center ps-3 pe-9 font-mono text-xs text-muted-foreground">
          <span className="min-w-0 truncate">{title}</span>
        </div>
      )}
      {!loading && (
        <CopyButton
          value={code}
          labels={{ copy: labels.copy, copied: labels.copied }}
          className={cn("absolute end-2.5 z-10", title ? "top-2.5" : "top-3")}
        />
      )}
      {body}
    </>
  );

  const name = title ?? lang ?? labels.code;
  return bare ? (
    <div role="group" aria-label={name} className={cn("relative", className)}>
      {frame}
    </div>
  ) : (
    <Shell aria-label={name} className={cn("relative", className)}>
      {frame}
    </Shell>
  );
}
