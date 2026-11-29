"use client";

import { useEffect, useState } from "react";
import { HtmlCodeBlock } from "@/components/ui/code-block";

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
    <HtmlCodeBlock
      bare
      code={source?.code ?? ""}
      html={source?.html}
      title={title}
      loading={!source}
      maxHeight={560}
    />
  );
}
