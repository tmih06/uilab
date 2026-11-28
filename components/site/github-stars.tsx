"use client";

import { useEffect, useState } from "react";
import { starsApi } from "@/lib/github-stars";

const cacheKey = "tuffer-ui:stars";
const maxAge = 60 * 60 * 1000;

const format = (n: number) =>
  n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;

/** The sessionStorage payload written below, validated on the way out. */
function parseSavedStars(value: unknown): { stars: number; at: number } | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "stars" in value &&
    typeof value.stars === "number" &&
    "at" in value &&
    typeof value.at === "number"
  ) {
    return { stars: value.stars, at: value.at };
  }
  return null;
}

function starCount(payload: unknown): number | null {
  return typeof payload === "object" &&
    payload !== null &&
    "stargazers_count" in payload &&
    typeof payload.stargazers_count === "number"
    ? payload.stargazers_count
    : null;
}

// One request per tab, shared by every counter on the page, cached for an hour.
let live: Promise<number | null> | undefined;
function liveStars() {
  live ??= (async () => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(cacheKey) ?? "null");
      const parsed = parseSavedStars(saved);
      if (parsed && Date.now() - parsed.at < maxAge) {
        return parsed.stars;
      }
    } catch {
      // Storage can be blocked or hold an outdated shape; fetch fresh instead.
    }
    try {
      const res = await fetch(starsApi);
      const count = res.ok ? starCount(await res.json()) : null;
      if (count === null) {
        return null;
      }
      try {
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({ stars: count, at: Date.now() }),
        );
      } catch {
        // Caching is best-effort; the count is still returned.
      }
      return count;
    } catch {
      return null;
    }
  })();
  return live;
}

/** The repo's star count: the build-time value first, then a live one. */
export function GitHubStars({
  initial,
  className,
}: {
  initial: number | null;
  className?: string;
}) {
  const [stars, setStars] = useState(initial);

  useEffect(() => {
    let active = true;
    // liveStars never rejects: every failure path resolves to null instead.
    void liveStars().then((count) => {
      if (active && count !== null) {
        setStars(count);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (stars === null) {
    return null;
  }
  return (
    <span className={className} aria-label={`${stars} stars`}>
      {format(stars)}
    </span>
  );
}
