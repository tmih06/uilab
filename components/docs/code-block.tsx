import { cn } from "@/lib/utils";
import { CopyButton } from "@/components/ui/action-button";
import { Panel, shellFrame } from "@/components/ui/surface";

export function CodeBlock({
  code,
  html,
  title,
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
    <div className={cn("group relative", shellFrame, className)}>
      {title && (
        <div className="flex h-9 items-center pr-9 pl-3 font-mono text-xs text-muted-foreground">
          {title}
        </div>
      )}
      <CopyButton
        value={code}
        className={cn("absolute right-2.5 z-10", title ? "top-2.5" : "top-3")}
      />
      <Panel
        className="code max-h-[inherit] overflow-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
