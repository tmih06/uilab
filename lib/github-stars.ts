import { siteConfig } from "@/lib/site";

const repo = new URL(siteConfig.github).pathname.slice(1);
export const starsApi = `https://api.github.com/repos/${repo}`;

function starCount(payload: unknown): number | null {
  return typeof payload === "object" &&
    payload !== null &&
    "stargazers_count" in payload &&
    typeof payload.stargazers_count === "number"
    ? payload.stargazers_count
    : null;
}

async function fetchStars(): Promise<number | null> {
  try {
    const res = await fetch(starsApi, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) {
      return null;
    }
    const payload: unknown = await res.json();
    return starCount(payload);
  } catch {
    return null;
  }
}

// Read once per build; the page then refreshes it in the browser.
let stars: Promise<number | null> | undefined;
export function buildStars() {
  stars ??= fetchStars();
  return stars;
}
