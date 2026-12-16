"use client";

import { Panel, shellFrame } from "@/components/ui/surface";
import { Link } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { CatalogEntry } from "@/lib/catalog";
import { loadDemo } from "@/components/docs/demo";
import { CardInfo } from "./card-info";
import { ComponentThumbnail } from "./component-thumbnail";
import { openQuickView, preloadQuickView } from "./quick-view-store";

export function ComponentCard({
  entry,
  fresh,
  eager,
}: {
  entry: CatalogEntry;
  fresh?: boolean;
  eager?: boolean;
}) {
  // Moving the pointer onto a card fetches what its preview will need. Enter
  // alone also fires when scrolling carries a card under a stationary pointer.
  const preload = () => {
    preloadQuickView();
    void loadDemo(entry.slug)?.catch(() => undefined);
  };

  return (
    <li className="flex [contain-intrinsic-size:auto_24rem] [content-visibility:auto]">
      <Link
        href={`/components/${entry.slug}`}
        // A plain click opens the preview; modified clicks keep their link behaviour.
        onClick={(e) => {
          // A walkthrough tapping the demo inside must not open the card.
          if (!e.nativeEvent.isTrusted) {
            e.preventDefault();
            return;
          }
          const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
          if (e.button !== 0 || modified || entry.status !== "ready") {
            return;
          }
          if (openQuickView(entry, e.currentTarget, fresh)) {
            e.preventDefault();
          }
        }}
        onPointerMove={preload}
        onFocus={preload}
        className={cn(
          shellFrame,
          "group flex flex-1 stagger-in flex-col transition-[background-color,scale] duration-200 ease-ui-out focus-visible:-outline-offset-2 active:scale-[0.99] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--surface),var(--foreground)_5%)]",
        )}
      >
        <Panel data-flight="media" className="relative aspect-[16/10] overflow-hidden">
          <ComponentThumbnail
            slug={entry.slug}
            variant={entry.variants[0]}
            eager={eager}
          />
        </Panel>
        <CardInfo entry={entry} fresh={fresh} />
      </Link>
    </li>
  );
}
