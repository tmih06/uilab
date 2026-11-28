import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { MatchField } from "@/components/ui/match-field";

export function Shortlist({ role, matches }: { role: Role; matches: Match[] }) {
  return (
    <MatchField
      title={role.title}
      subtitle={\`\${matches.length} applicants · ranked by fit\`}
      sectors={["Design systems", "Fintech", "Consumer apps", "Agency"]}
      items={matches.map((m) => ({
        id: m.id,
        name: m.name,
        sector: m.backgroundIndex,
        score: m.fit, // 0–1 from your ranking model
      }))}
      threshold={0.85}
      onSelect={(item) => openProfile(item.id)}
    />
  );
}

// Pass null while the matching request is in flight; keep stale data and set
// loading when refetching.
export function MatchState({ query }: { query: MatchQuery }) {
  return (
    <MatchField
      title="Best fits"
      sectors={query.data?.sectors ?? null}
      items={query.data?.items ?? null}
      loading={query.isRefetching}
      skeleton={{ count: query.data?.sectors.length ?? 4 }}
    />
  );
}`,
  props: [
    {
      name: "sectors",
      type: "string[] | null",
      required: true,
      description: "Categories around the edge, clockwise from the top.",
    },
    {
      name: "items",
      type: "MatchItem[] | null",
      required: true,
      description:
        "Placed in their sector, closer to the middle the higher they score. Items at or above the threshold get a label.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when stale matches are available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Loading footprint hint for the number of sectors. Falls back to stale sectors, then 4.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "rings",
      type: "number[]",
      default: "[0.5, 0.7, 0.85]",
      description: "Scores drawn as dashed, labeled rings.",
    },
    {
      name: "threshold",
      type: "number",
      default: "highest ring",
      description: "Strong-fit score. Its ring and the dots inside it are tinted brand.",
    },
    {
      name: "min",
      type: "number",
      default: "lowest ring − 0.15",
      description: "Score on the outer edge. Lower scores are clamped to it.",
    },
    {
      name: "icon",
      type: "Icon",
      default: "Briefcase",
      description: "Phosphor icon in the middle: the role or request being matched.",
    },
    {
      name: "onSelect",
      type: "(item: MatchItem) => void",
      description:
        "Called when an item is hovered, clicked or reached with the arrow keys.",
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for scores shown as percentages.",
    },
    {
      name: "labels",
      type: "Partial<MatchFieldLabels>",
      description:
        'Your own UI strings (loading announcement, the "above 85%" badge and screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the plot itself keeps its clockwise layout.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type MatchItem = {
  id: string;
  name: string;
  initials?: string; // defaults to the first letters of the name
  sector: number;    // index into sectors
  score: number;     // 0–1, higher sits closer to the middle
  color?: string;    // avatar color, defaults to a categorical palette
};`,
};
