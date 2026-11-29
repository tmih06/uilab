"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/ui/action-button";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel } from "@/components/ui/surface";

type Source = { code: string; html: string };

const cache = new Map<string, Promise<Source>>();

/** Starts the request early (e.g. on tab hover) and dedupes repeat calls. */
export function loadSource(slug: string) {
  let request = cache.get(slug);
  if (!request) {
    request = fetch(`/source/${slug}`).then((res) => res.json());
    cache.set(slug, request);
  }
  return request;
}

/** Warms the cache on hover; a failure is left for the Code tab to surface. */
export function prefetchSource(slug: string) {
  loadSource(slug).catch(() => {
    // Best-effort prefetch: the shared request is handled again when the tab opens.
  });
}

export function SourceCode({ slug, title }: { slug: string; title: string }) {
  const [source, setSource] = useState<Source>();

  useEffect(() => {
    let live = true;
    loadSource(slug).then(
      (s) => {
        if (live) {
          setSource(s);
        }
      },
      () => {
        // A failed fetch leaves the loading skeleton in place.
      },
    );
    return () => {
      live = false;
    };
  }, [slug]);

  return (
    <div className="relative">
      <div className="flex h-9 items-center pr-9 pl-3 font-mono text-xs text-muted-foreground">
        {title}
      </div>
      {source && (
        <CopyButton value={source.code} className="absolute top-2.5 right-2.5" />
      )}
      {source ? (
        <Panel
          className="code max-h-[560px] overflow-auto"
          dangerouslySetInnerHTML={{ __html: source.html }}
        />
      ) : (
        <Panel aria-busy="true" className="p-5">
          <SkeletonGroup className="flex flex-col gap-2.5">
            <span className="sr-only">Loading source…</span>
            {[72, 54, 88, 40, 66, 80, 48].map((w) => (
              <Skeleton key={w} className="h-3" style={{ width: `${w}%` }} />
            ))}
          </SkeletonGroup>
        </Panel>
      )}
    </div>
  );
}
