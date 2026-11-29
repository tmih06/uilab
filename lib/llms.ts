import { catalog, getCategory, getTag } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { componentDocs } from "@/lib/docs";
import { siteConfig } from "@/lib/site";

export const installUrl = (slug: string) => `${siteConfig.url}/r/${slug}.json`;

export const installCommand = (slug: string) =>
  `npx shadcn@latest add ${installUrl(slug)}`;

export function header() {
  return [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    "Components are React 19 + Tailwind CSS v4 + motion, with a shadcn registry for reuse across projects. Installing copies the source into components/ui and adds theme tokens (surface, surface-raised, border-strong, brand, positive, negative, warning) on top of the standard shadcn tokens.",
    "",
  ];
}

export function componentSection(entry: CatalogEntry) {
  const docs = componentDocs[entry.slug];
  const lines = [
    `## ${entry.name}`,
    "",
    entry.description,
    "",
    `- Category: ${getCategory(entry.category).name}`,
    `- Tags: ${entry.tags.map((id) => getTag(id).name).join(", ")}`,
    `- Docs: ${siteConfig.url}/components/${entry.slug}`,
    `- Install: \`${installCommand(entry.slug)}\``,
    "",
  ];
  if (!docs?.props.length) {
    return lines;
  }
  lines.push(
    "### Props",
    "",
    "| Prop | Type | Default | Description |",
    "| --- | --- | --- | --- |",
  );
  for (const prop of docs.props) {
    const type = prop.type.replaceAll("|", String.raw`\|`);
    lines.push(
      `| ${prop.name}${prop.required ? " (required)" : ""} | \`${type}\` | ${prop.default ? `\`${prop.default}\`` : "—"} | ${prop.description} |`,
    );
  }
  lines.push("", "### Usage", "", "```tsx", docs.usage, "```", "");
  if (docs.types) {
    lines.push("### Types", "", "```ts", docs.types, "```", "");
  }
  return lines;
}

export function llmsTxt() {
  const lines = [
    ...header(),
    "## Docs",
    "",
    `- [Installation](${siteConfig.url}/docs/installation): shadcn init, theme tokens, the cn helper and motion.`,
    `- [Full reference](${siteConfig.url}/llms-full.txt): every component with props, usage and types.`,
    "",
    "## Components",
    "",
    ...catalog.map(
      (entry) =>
        `- [${entry.name}](${siteConfig.url}/components/${entry.slug}): ${entry.description} (${getCategory(entry.category).name}; tags: ${entry.tags.map((id) => getTag(id).name).join(", ")}). Install: \`${installCommand(entry.slug)}\``,
    ),
    "",
  ];
  return lines.join("\n");
}

export function llmsFull() {
  return [...header(), ...catalog.flatMap(componentSection)].join("\n");
}
