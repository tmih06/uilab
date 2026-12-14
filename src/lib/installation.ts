import { siteConfig } from "@/lib/site";

const r = (name: string) => `${siteConfig.url}/r/${name}.json`;

export const installationCommands = {
  init: "pnpm dlx shadcn@latest init",
  add: `pnpm dlx shadcn@latest add ${r("tool-approval-queue")}`,
  theme: `pnpm dlx shadcn@latest add ${r("theme")}`,
  manual:
    "pnpm add motion @phosphor-icons/react clsx tailwind-merge @ui-sdk/core@0.1.0-beta.18 @ui-sdk/react@0.1.0-beta.18",
  utils: `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}`,
  mockRun: `# Demos and previews are driven by a scripted run — handy for your own tests too.
pnpm dlx shadcn@latest add ${r("use-mock-run")}`,
} as const;

export type InstallationCommand = keyof typeof installationCommands;
