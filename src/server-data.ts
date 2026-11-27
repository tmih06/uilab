import { readFile } from "node:fs/promises";
import path from "node:path";
import { getEntry } from "@/lib/catalog";
import { componentDocs } from "@/lib/docs";
import { buildStars } from "@/lib/github-stars";
import { highlight } from "@/lib/highlight";
import { installationCommands, type InstallationCommand } from "@/lib/installation";
import { tokensCss } from "@/lib/theme-tokens";
import type { StaticData } from "@/src/static-data";

async function installationData() {
  const keys = Object.keys(installationCommands) as InstallationCommand[];
  const highlighted = Object.fromEntries(
    await Promise.all(
      keys.map(async (key) => [
        key,
        await highlight(installationCommands[key], key === "utils" ? "ts" : "bash"),
      ]),
    ),
  ) as Record<InstallationCommand, string>;
  const css = tokensCss(
    await readFile(path.join(process.cwd(), "src/globals.css"), "utf8"),
  );
  return {
    commands: { ...installationCommands },
    highlighted,
    tokensCss: css,
    tokensHtml: await highlight(css, "css"),
  };
}

async function componentData(slug: string) {
  const docs = componentDocs[slug];
  if (!getEntry(slug) || !docs) return undefined;
  return {
    slug,
    usage: docs.usage,
    usageHtml: await highlight(docs.usage),
    ...(docs.types && {
      types: docs.types,
      typesHtml: await highlight(docs.types, "ts"),
    }),
  };
}

/** Build-time data needed to render one route identically during hydration. */
export async function loadStaticData(pathname: string): Promise<StaticData> {
  const [stars] = await Promise.all([buildStars()]);
  const data: StaticData = { stars };
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (path === "/docs/installation") data.installation = await installationData();

  const component = path.match(/^\/components\/([\w-]+)$/)?.[1];
  if (component) data.component = await componentData(component);

  return data;
}
