import { HtmlCodeBlock } from "@/components/ui/code-block";

export function CodeBlock({
  code,
  html,
  title,
  lang,
  className,
}: {
  code: string;
  /** Shiki HTML prerendered with the page so hydration uses identical markup. */
  html: string;
  lang?: string;
  title?: string;
  className?: string;
}) {
  return (
    <HtmlCodeBlock
      code={code}
      html={html}
      title={title}
      lang={lang}
      className={className}
    />
  );
}
