/**
 * Generates registry.json from the catalog, then `shadcn build` turns it into
 * public/r/*.json. Theme tokens are read from src/globals.css so the site and
 * the installed components can never drift apart.
 *
 *   VITE_SITE_URL=https://uilab.tmih06.com bun scripts/build-registry.mts
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { catalog } from "../src/lib/catalog.ts";
import { siteConfig } from "../src/lib/site.ts";
import { parseTokens, themeEntries } from "../src/lib/theme-tokens.ts";
import packageJson from "../package.json" with { type: "json" };

const base = siteConfig.url.replace(/\/$/, "");

const globalsCss = readFileSync("src/globals.css", "utf8");

/**
 * npm and registry dependencies come straight from each file's imports, so a
 * component can never ship without the primitives or packages it uses.
 *   "@/components/ui/<name>" → <base>/r/<name>.json
 *   "@/lib/motion-tokens"    → <base>/r/motion-tokens.json
 *   "@/lib/recipes"          → <base>/r/recipes.json
 *   "@/lib/utils"            → shadcn's built-in utils item
 *   any bare package         → npm dependency (react and next are assumed)
 */
const builtIn = /^(react|react-dom|next)(\/|$)/;

function dependenciesOf(path: string) {
  const source = readFileSync(path, "utf8");
  const importFrom = /^\s*import\s+(?:type\s+)?(?:[^;"']+?\s+from\s+)?["']([^"']+)["']/gm;
  const exportFrom = /^\s*export\s+(?:type\s+)?[^;"']+?\s+from\s+["']([^"']+)["']/gm;
  const specifiers = [...source.matchAll(importFrom), ...source.matchAll(exportFrom)].map(
    (m) => m[1],
  );
  const npm = new Set<string>();
  const registry = new Set<string>();
  for (const spec of specifiers) {
    const ui = spec.match(/^@\/components\/ui\/([\w-]+)$/);
    if (ui) {
      registry.add(`${base}/r/${ui[1]}.json`);
    } else if (
      spec === "@/lib/motion-tokens" ||
      spec === "@/lib/recipes" ||
      spec === "@/lib/component-utils"
    ) {
      registry.add(`${base}/r/${spec.slice("@/lib/".length)}.json`);
    } else if (spec === "@/lib/utils") {
      registry.add("utils");
    } else if (!spec.startsWith("@/") && !spec.startsWith(".") && !builtIn.test(spec)) {
      const pkg = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (pkg === "@ui-sdk/react" || pkg === "@ui-sdk/core") {
        npm.add(`@ui-sdk/core@${packageJson.dependencies["@ui-sdk/core"]}`);
        npm.add(`@ui-sdk/react@${packageJson.dependencies["@ui-sdk/react"]}`);
      } else {
        npm.add(pkg);
      }
    }
  }
  return { dependencies: [...npm].sort(), registryDependencies: [...registry] };
}

// Runtime companions that are part of one component rather than separate
// catalog entries. They ship in the same registry item so imports within the
// installed component resolve.
const companionFiles = new Map(
  Object.entries({
    "command-palette": ["registry/command-palette/search-trigger.tsx"],
  } satisfies Record<string, Array<string>>),
);

const items = [
  {
    name: "theme",
    type: "registry:theme",
    title: "Theme tokens",
    description: "Surface, accent and status tokens shared by every component.",
    cssVars: {
      theme: themeEntries,
      light: parseTokens(globalsCss, ":root"),
      dark: parseTokens(globalsCss, ".dark"),
    },
  },
  {
    name: "motion-tokens",
    type: "registry:lib",
    title: "Motion tokens",
    description: "Shared easing curves, springs and enter/exit transitions.",
    files: [{ path: "registry/motion-tokens/motion-tokens.ts", type: "registry:lib" }],
  },
  {
    name: "recipes",
    type: "registry:lib",
    title: "Style recipes",
    description:
      "The shared fills, shapes, sizes and transitions components are built from.",
    registryDependencies: [`${base}/r/theme.json`],
    files: [{ path: "registry/recipes/recipes.ts", type: "registry:lib" }],
  },
  {
    name: "component-utils",
    type: "registry:lib",
    title: "Component utilities",
    description: "Shared measurement, geometry and key-narrowing helpers.",
    files: [
      { path: "registry/component-utils/component-utils.ts", type: "registry:lib" },
    ],
  },
  {
    name: "i18n",
    type: "registry:ui",
    title: "i18n",
    description: "I18nProvider: one place to set the language of every component.",
    files: [{ path: "registry/i18n/i18n.tsx", type: "registry:ui" }],
  },
  {
    name: "use-mock-run",
    type: "registry:hook",
    title: "useMockRun",
    description: "Plays scripted agent runs for demos and tests.",
    files: [{ path: "registry/use-mock-run/use-mock-run.ts", type: "registry:hook" }],
  },
  ...catalog
    .filter((entry) => entry.status === "ready")
    .map((entry) => {
      const path = `registry/${entry.slug}/${entry.slug}.tsx`;
      const paths = [path, ...(companionFiles.get(entry.slug) ?? [])];
      const deps = paths.reduce(
        (all, file) => {
          const fileDeps = dependenciesOf(file);
          return {
            dependencies: [
              ...new Set([...all.dependencies, ...fileDeps.dependencies]),
            ].sort(),
            registryDependencies: [
              ...new Set([...all.registryDependencies, ...fileDeps.registryDependencies]),
            ],
          };
        },
        { dependencies: [] as Array<string>, registryDependencies: [] as Array<string> },
      );
      return {
        name: entry.slug,
        type: "registry:ui",
        title: entry.name,
        description: entry.description,
        categories: [entry.category],
        meta: { tags: entry.tags },
        dependencies: deps.dependencies,
        registryDependencies: [`${base}/r/theme.json`, ...deps.registryDependencies],
        files: paths.map((file) => ({ path: file, type: "registry:ui" })),
      };
    }),
];

// Every shipped file carries the license line, so the notice travels with the
// code into projects that install it.
const notice = "// uilab (https://uilab.tmih06.com) · MIT License";
const unmarked = items
  .flatMap((item) => (("files" in item && item.files) || []).map((file) => file.path))
  .filter((path) => !readFileSync(path, "utf8").startsWith(notice));
if (unmarked.length) {
  throw new Error(`Add the license line to the top of:\n  ${unmarked.join("\n  ")}`);
}

// Skeleton variants are part of the public contract: they must be final in the
// switcher, have an exact demo branch, and document the loading prop.
for (const entry of catalog.filter((item) => item.status === "ready")) {
  const variants = entry.variants;
  if (new Set(variants).size !== variants.length) {
    throw new Error(`${entry.slug}: duplicate preview variants`);
  }
  const skeletonAt = variants.indexOf("Skeleton");
  if (skeletonAt === -1) {
    continue;
  }
  if (skeletonAt === 0 || skeletonAt !== variants.length - 1) {
    throw new Error(`${entry.slug}: the Skeleton variant must be the final variant`);
  }
  const demo = readFileSync(`registry/${entry.slug}/demo.tsx`, "utf8");
  if (!/variant\s*={2,3}\s*["']Skeleton["']/.test(demo)) {
    throw new Error(`${entry.slug}: demo.tsx must branch on variant === "Skeleton"`);
  }
  const docs = readFileSync(`registry/${entry.slug}/docs.ts`, "utf8");
  if (!/name:\s*["']loading["']/.test(docs)) {
    throw new Error(`${entry.slug}: docs.ts must document the loading prop`);
  }
}

const registry = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: siteConfig.shortName,
  homepage: base,
  items,
};

writeFileSync("registry.json", JSON.stringify(registry, null, 2) + "\n");
console.log(`registry.json: ${items.length} items (base ${base})`);
execFileSync("node_modules/.bin/shadcn", ["build", "--output", "public/r"], {
  stdio: "inherit",
});
