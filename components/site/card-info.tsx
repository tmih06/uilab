import type { ElementType, ReactNode } from "react";
import type { CatalogEntry } from "@/lib/catalog";
import { getCategory, getTag } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { tagHue } from "./tag-chip";

type TextTag = ElementType<{
  className?: string;
  children?: ReactNode;
  "data-flight"?: string;
}>;

/** Everything under a card's thumbnail; the preview shows the very same block. */
export function CardInfo({
  entry,
  fresh,
  full,
  title: Title = "h3",
  description: Description = "p",
}: {
  entry: CatalogEntry;
  fresh?: boolean;
  /** The whole description, where a card cuts it at two lines. */
  full?: boolean;
  title?: TextTag;
  description?: TextTag;
}) {
  return (
    <div data-flight="info" className="flex flex-1 flex-col">
      <div className="flex flex-col gap-1 px-3 pt-3 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <Title className="flex min-w-0 items-center gap-2 font-medium">
            <span className="truncate">{entry.name}</span>
            {fresh && (
              <span className="shrink-0 rounded-full bg-brand/15 px-2 py-0.5 text-[0.6875rem] leading-none font-medium text-brand">
                New
              </span>
            )}
          </Title>
          <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
            {`${entry.variants.length} ${entry.variants.length === 1 ? "variant" : "variants"}`}
          </span>
        </div>
        <Description
          data-flight="description"
          className={cn("text-sm text-muted-foreground", !full && "line-clamp-2")}
        >
          {entry.description}
        </Description>
        <div data-flight="tags" className="mt-1.5 flex flex-wrap gap-1">
          {entry.tags.map((id) => {
            const tag = getTag(id);
            return tag.group === "pattern" ? (
              <span
                key={id}
                className="tag-chip h-5 px-2 text-[0.6875rem]"
                style={tagHue(id)}
              >
                #{id}
              </span>
            ) : null;
          })}
        </div>
      </div>
      <p
        data-flight="footer"
        className="mt-auto px-3 pb-2.5 text-[0.8125rem] text-muted-foreground/80"
      >
        {`${getTag(entry.tags[0]).name} · ${getCategory(entry.category).name}`}
      </p>
    </div>
  );
}
