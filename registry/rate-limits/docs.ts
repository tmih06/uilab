import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { RateLimits } from "@/components/ui/rate-limits";

// Fill it from the rate-limit headers on each API response.
export function Limits({ headers, queue, retryAfter }: Props) {
  return (
    <RateLimits
      data={{
        model: "opus-5.5 · Tier 3",
        limits: [
          {
            id: "req",
            label: "Requests",
            limit: Number(headers["requests-limit"]),
            remaining: Number(headers["requests-remaining"]),
            resetsInMs: msUntil(headers["requests-reset"]),
          },
          // …input and output tokens the same way
        ],
        queued: queue, // calls your client is holding back
        retryAfterMs: retryAfter * 1000, // from a 429's retry-after header
      }}
      onRetry={() => client.flushQueue()}
    />
  );
}

// Pass null while the first response is in flight; keep stale data and set
// loading when refetching.
export function LimitsState({ query }: { query: LimitsQuery }) {
  return (
    <RateLimits
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "{ model?: string; limits: RateLimit[]; queued?: QueuedCall[]; retryAfterMs?: number } | null",
      required: true,
      description:
        "One gauge per limit. retryAfterMs (or a bucket at zero) switches to the throttled state; both timers count down locally. Pass null while the limits load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale data is available. Neutral placeholders only — never the warning tint, so it can't be read as real throttling.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of bucket row placeholders.",
    },
    {
      name: "onRetry",
      type: "() => void",
      description:
        "Called by Retry now, which unlocks when the retry-after countdown ends.",
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for counts.",
    },
    {
      name: "labels",
      type: "Partial<RateLimitsLabels>",
      description:
        'Your own UI strings (loading, status, countdowns, queue, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the bars fill from the right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type RateLimit = {
  id: string;
  label: string; // shown as "<label> / min"
  limit: number;
  remaining: number;
  resetsInMs: number;
};

type QueuedCall = { id: string; label: string; tokens?: number };`,
};
