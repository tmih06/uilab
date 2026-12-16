"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/action-button";
import { HtmlCodeBlock } from "@/components/ui/code-block";

type Source = { code: string; html: string };

const cache = new Map<string, Promise<Source>>();

function isSourcePayload(value: unknown): value is Source {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "html" in value &&
    typeof value.html === "string"
  );
}

/** Starts the request early (e.g. on tab hover) and dedupes repeat calls. */
export function loadSource(slug: string): Promise<Source> {
  let request = cache.get(slug);
  if (!request) {
    request = fetch(`/source/${slug}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data: unknown = await res.json();
        if (!isSourcePayload(data)) {
          throw new Error("Invalid source response");
        }
        return data;
      })
      .catch((error: unknown) => {
        cache.delete(slug);
        throw error;
      });
    cache.set(slug, request);
  }
  return request;
}

/** Warms the cache on hover; failures can be retried on render. */
export function prefetchSource(slug: string) {
  loadSource(slug).catch(() => {
    // Best-effort prefetch: the shared request is handled again when rendered.
  });
}

export function SourceCode({ slug, title }: { slug: string; title: string }) {
  const [source, setSource] = useState<Source>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadSource(slug).then(
      (s) => {
        if (live) {
          setSource(s);
          setFailed(false);
        }
      },
      () => {
        if (live) {
          setFailed(true);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [slug, attempt]);

  if (failed && !source) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-inset p-4 text-[0.8125rem] text-muted-foreground">
        <span>Could not load {title}.</span>
        <Button
          size="sm"
          variant="raised"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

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
