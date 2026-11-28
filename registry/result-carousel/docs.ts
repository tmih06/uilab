import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ResultCarousel } from "@/components/ui/result-carousel";

// Render search results the agent found; the action hands the pick back to it.
export function HotelsAnswer({ results }: { results: Hotel[] }) {
  return (
    <ResultCarousel
      title="Hotels in Lisbon"
      subtitle="Nov 14–17 · 2 guests"
      data={results.map((h) => ({
        id: h.id,
        title: h.name,
        meta: h.area,
        price: \`$\${h.rate} / night\`,
        rating: h.rating,
        image: h.photoUrl,
        action: "Book",
      }))}
      onAction={(item) => agent.send(\`Book \${item.title}\`)}
    />
  );
}

// While the search runs, pass null — the cards load as blank placeholders the
// arrows can't scroll, with the title and search criteria still visible.
export function HotelsLoading({ search }: { search: HotelSearch }) {
  return (
    <ResultCarousel
      title="Hotels in Lisbon"
      subtitle="Nov 14–17 · 2 guests"
      data={search.results ?? null}
      loading={search.isRefetching}
      skeleton={{ count: 3 }}
      onAction={(item) => agent.send(\`Book \${item.title}\`)}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "ResultItem[] | null",
      required: true,
      description:
        "Cards in order. New items can be appended while results stream in. Pass null while they load — an empty array is a valid empty result set.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale results are available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of placeholder cards.",
    },
    {
      name: "title",
      type: "string",
      required: true,
      description: "Header title and the carousel's accessible name.",
    },
    {
      name: "subtitle",
      type: "string",
      description: "Replaces the default result count.",
    },
    {
      name: "compact",
      type: "boolean",
      default: "false",
      description: "Narrower cards without the image area.",
    },
    {
      name: "onAction",
      type: "(item: ResultItem) => void",
      description: "Adds a button to each card; the first card's button is primary.",
    },
    {
      name: "onOpen",
      type: "(item: ResultItem) => void",
      description: "Makes the title and image open the item.",
    },
    {
      name: "labels",
      type: "Partial<ResultCarouselLabels>",
      description:
        'Your own UI strings (results, Previous / Next, the loading announcement, screen-reader text). Right-to-left works under `dir="rtl"`; paging and the arrows flip.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type ResultItem = {
  id: string;
  title: string;
  meta?: string;   // one line under the title
  price?: string;  // right-aligned, e.g. "$214 / night"
  rating?: number; // 0–5
  image?: string;  // URL; without it a gradient from \`tint\`
  tint?: string;
  badge?: string;  // e.g. "Best match"
  action?: string; // button label, default "Select"
};

// The track scrolls with snap; arrows page by one card and disable at the ends.`,
};
