const viteSiteUrl =
  typeof import.meta.env === "undefined" ? undefined : import.meta.env.VITE_SITE_URL;
const processSiteUrl =
  typeof process === "undefined" ? undefined : process.env.VITE_SITE_URL;

export const siteConfig = {
  name: "TUFFER-UI",
  shortName: "tuffer-ui",
  tagline: "free React components for AI chat and agent UIs",
  description:
    "Free, open-source React components for AI-agent interfaces: chats, tool calls, approvals, plans, traces, memory and usage.",
  // Local builds set VITE_SITE_URL so registry links point at the dev server.
  url: viteSiteUrl ?? processSiteUrl ?? "https://ui.tmih06.com",
  github: "https://github.com/tmih06/tuffer-ui",
  author: { name: "@tmih06", url: "https://github.com/tmih06" },
  license: "MIT",
} as const;
