const viteSiteUrl =
  import.meta.env === undefined ? undefined : import.meta.env.VITE_SITE_URL;
const processSiteUrl =
  typeof process === "undefined" ? undefined : process.env.VITE_SITE_URL;

export const siteConfig = {
  name: "uilab",
  shortName: "uilab",
  tagline: "free React components for AI chat and agent UIs",
  description:
    "uilab is a free, open-source React component library for AI chat and agent interfaces: chats, tool calls, approvals, traces, memory and usage.",
  // Local builds set VITE_SITE_URL so registry links point at the dev server.
  url: viteSiteUrl ?? processSiteUrl ?? "https://uilab.tmih06.com",
  github: "https://github.com/tmih06/uilab",
  author: { name: "@tmih06", url: "https://github.com/tmih06" },
  maintainer: {
    name: "Thanh Minh",
    handle: "@tmih06",
    url: "https://tmih06.com",
    github: "https://github.com/tmih06",
    x: "https://x.com/tmih06",
  },
  license: "MIT",
} as const;
