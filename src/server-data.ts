import { readFile } from "node:fs/promises";
import path from "node:path";
import { getEntry } from "@/lib/catalog";
import { componentDocs } from "@/lib/docs";
import { buildStars } from "@/lib/github-stars";
import { highlight } from "@/lib/highlight";
import { installationCommands } from "@/lib/installation";
import { tokensCss } from "@/lib/theme-tokens";
import type { StaticData } from "@/src/static-data";

// Every promise starts before the first await, so highlighting stays parallel
// while each key is resolved by name — no key ordering or casting involved.
async function installationData() {
  const pending = {
    init: highlight(installationCommands.init, "bash"),
    add: highlight(installationCommands.add, "bash"),
    theme: highlight(installationCommands.theme, "bash"),
    manual: highlight(installationCommands.manual, "bash"),
    utils: highlight(installationCommands.utils, "ts"),
    mockRun: highlight(installationCommands.mockRun, "bash"),
  };
  const highlighted = {
    init: await pending.init,
    add: await pending.add,
    theme: await pending.theme,
    manual: await pending.manual,
    utils: await pending.utils,
    mockRun: await pending.mockRun,
  };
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
  if (!getEntry(slug) || !docs) {
    return undefined;
  }
  return {
    slug,
    docs,
    usageHtml: await highlight(docs.usage),
    ...(docs.types && {
      typesHtml: await highlight(docs.types, "ts"),
    }),
  };
}

/** Build-time data needed to render one route identically during hydration. */
const buildTime = Date.now();

export async function loadStaticData(pathname: string): Promise<StaticData> {
  const stars = await buildStars();
  const data: StaticData = { stars, buildTime };
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (path === "/docs/installation") {
    data.installation = await installationData();
  }

  const component = path.match(/^\/components\/([\w-]+)$/)?.[1];
  if (component) {
    data.component = await componentData(component);
  }

  return data;
}
