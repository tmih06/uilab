import type { PlaygroundModule } from "@/lib/playground";

/**
 * Every component's playground module, loaded eagerly: the files are tiny
 * data-only modules (a control list and an optional snippet builder), and
 * eager loading lets the prerendered page include the controls panel.
 * Components without a `playground.ts` simply have no entry.
 */
const modules = import.meta.glob<PlaygroundModule>("/registry/*/playground.ts", {
  eager: true,
});

export function getPlayground(slug: string): PlaygroundModule | undefined {
  return modules[`/registry/${slug}/playground.ts`];
}
