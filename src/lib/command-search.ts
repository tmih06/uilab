/**
 * Token-aware matching for the site command picker: every whitespace
 * token in the query must appear (case-insensitively) somewhere across
 * the item's label, description and keywords. "tool queue" therefore
 * finds "Tool Approval Queue" even though the words are not adjacent,
 * which a plain contains/substring filter misses.
 */
export type CommandSearchable = {
  label: string;
  description?: string;
  keywords?: Array<string>;
};

export function queryTokens(query: string): Array<string> {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function matchesCommandQuery(item: CommandSearchable, query: string): boolean {
  const tokens = queryTokens(query);
  if (tokens.length === 0) {
    return true;
  }
  const haystack = [item.label, item.description ?? "", ...(item.keywords ?? [])]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}
