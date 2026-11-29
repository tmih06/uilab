"use client";

import { Link } from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import type { CatalogEntry } from "@/lib/catalog";
import { getCategory, getTag } from "@/lib/catalog";
import { loadDemo } from "@/components/docs/demo";
import { ComponentThumbnail } from "./component-thumbnail";
import { tagHue } from "./tag-chip";

export function ComponentCard({
  entry,
  fresh,
}: {
  entry: CatalogEntry;
  fresh?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const intent = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(intent.current), []);

  const preload = () => void loadDemo(entry.slug)?.catch(() => undefined);
  // Hovering only mounts the live demo after a deliberate pause, so sweeping
  // the mouse across the grid stays free. The wait doubles as preload time.
  const hoverStart = () => {
    preload();
    clearTimeout(intent.current);
    intent.current = setTimeout(() => setPlaying(true), 500);
  };
  const hoverEnd = () => {
    clearTimeout(intent.current);
    setPlaying(false);
  };

  return (
    <li className="flex [contain-intrinsic-size:auto_24rem] [content-visibility:auto]">
      <Link
        href={`/components/${entry.slug}`}
        // Preview plays on mouse hover and keyboard focus only. On touch, swapping
        // the thumbnail on tap makes iOS treat the tap as a hover and drop the click.
        onPointerEnter={(e) => e.pointerType === "mouse" && hoverStart()}
        onPointerLeave={hoverEnd}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) {
            preload();
            clearTimeout(intent.current);
            setPlaying(true);
          }
        }}
        onBlur={() => setPlaying(false)}
        className="group flex flex-1 stagger-in flex-col rounded-[1.375rem] bg-surface p-1.5 transition-[background-color,scale] duration-200 ease-ui-out focus-visible:-outline-offset-2 active:scale-[0.99] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--surface),var(--foreground)_5%)]"
      >
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-inset">
          <ComponentThumbnail
            slug={entry.slug}
            variant={entry.variants[0]}
            playing={playing}
          />
        </div>
        <div className="flex flex-col gap-1 px-3 pt-3 pb-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex min-w-0 items-center gap-2 font-medium">
              <span className="truncate">{entry.name}</span>
              {fresh && (
                <span className="shrink-0 rounded-full bg-brand/15 px-2 py-0.5 text-[0.6875rem] leading-none font-medium text-brand">
                  New
                </span>
              )}
            </h3>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {`${entry.variants.length} ${entry.variants.length === 1 ? "variant" : "variants"}`}
            </span>
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {entry.description}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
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
        <p className="mt-auto px-3 pb-2.5 text-[0.8125rem] text-muted-foreground/80">
          {`${getTag(entry.tags[0]).name} · ${getCategory(entry.category).name}`}
        </p>
      </Link>
    </li>
  );
}
