import type { CatalogEntry, CategoryId, ReuseTagId } from "./catalog.ts";
import { catalog, categories, reuseTags } from "./catalog.ts";

export type CatalogFilter = {
  reuse?: ReuseTagId;
  /** Only ever set together with `reuse`: categories unfold under a reuse tier. */
  category?: CategoryId;
};

export function matchesFilter(entry: CatalogEntry, { reuse, category }: CatalogFilter) {
  return (
    (!reuse || entry.tags.includes(reuse)) && (!category || entry.category === category)
  );
}

export function parseFilter(search: string): CatalogFilter {
  const params = new URLSearchParams(search);
  const reuse = reuseTags.find((tag) => tag.id === params.get("reuse"))?.id;
  // A category with nothing in the tier would be a dead end with no pill to leave it.
  const category = reuse
    ? categories.find(
        ({ id }) =>
          id === params.get("category") &&
          catalog.some((entry) => matchesFilter(entry, { reuse, category: id })),
      )?.id
    : undefined;
  return { reuse, category };
}

/** Query string for a filter, keeping any parameters in `search` it does not own. */
export function filterSearch(filter: CatalogFilter, search = "") {
  const params = new URLSearchParams(search);
  params.delete("reuse");
  params.delete("category");
  if (filter.reuse) {
    params.set("reuse", filter.reuse);
  }
  if (filter.category) {
    params.set("category", filter.category);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}
