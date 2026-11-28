import { ScreenHost } from "@/components/docs/screen-host";
import { getEntry, isScreen } from "@/lib/catalog";

/** A screen on its own, at the real viewport size — the "Full screen" docs link. */
export function ScreenPage({ slug }: { slug: string }) {
  const entry = getEntry(slug);
  if (!entry || !isScreen(entry)) {
    throw new Error(`Unknown screen: ${slug}`);
  }
  return <ScreenHost slug={slug} variants={entry.variants} />;
}
