const snapshots = new Map<string, Promise<string | null>>();

/** The prerendered markup behind a component's card thumbnail. */
export function loadSnapshot(slug: string) {
  let snapshot = snapshots.get(slug);
  if (!snapshot) {
    snapshot = fetch(`/thumbnails/${encodeURIComponent(slug)}.html`)
      .then((response) => (response.ok ? response.text() : null))
      .catch(() => null);
    snapshots.set(slug, snapshot);
  }
  return snapshot;
}
