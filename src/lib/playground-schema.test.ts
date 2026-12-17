import { describe, expect, test } from "vite-plus/test";
import { getPlayground } from "@/components/docs/playground-registry";
import { componentDocs } from "@/lib/docs";
import {
  PREVIEW_TAB_ID,
  SIZE_TAB_ID,
  THEME_TAB_ID,
  USAGE_TAB_ID,
  controlTabs,
} from "./playground";
import {
  JSON_PREFIX,
  NULL_SENTINEL,
  buildPlaygroundOverrides,
  buildUniversalUsage,
  collectSyncBindings,
  collectSyncCallbacks,
  encodePropValue,
  extractSnapshotValues,
  primaryTargetForDocs,
  resolvePlaygroundControls,
} from "./playground-schema";

describe("dynamic playground schema", () => {
  test("every documented component derives valid controls without reserved tab collisions", () => {
    for (const [slug, docs] of Object.entries(componentDocs)) {
      const controls = resolvePlaygroundControls(docs, getPlayground(slug), slug);
      const keys = controls.map((control) => control.key);
      expect(new Set(keys).size, slug).toBe(keys.length);
      for (const tab of controlTabs(controls)) {
        expect(tab.id, slug).not.toBe(PREVIEW_TAB_ID);
        expect(tab.id, slug).not.toBe(USAGE_TAB_ID);
        expect(tab.id, slug).not.toBe(THEME_TAB_ID);
        expect(tab.id, slug).not.toBe(SIZE_TAB_ID);
      }
      for (const control of controls) {
        if (control.type === "select" || control.type === "segmented") {
          expect(control.options, `${slug}.${control.key}`).toContain(control.default);
        }
      }
    }
  });

  test("every controlled change callback has a mirrorable inspector control", () => {
    // These callbacks report server/query side effects or one hunk toggle rather
    // than a controlled value owned by the component.
    const eventOnly = new Set([
      "command-palette:onQueryChange",
      "file-changes:onHunkChange",
      "select-field:onQueryChange",
      "design-board:onFrameChange",
    ]);

    for (const [slug, docs] of Object.entries(componentDocs)) {
      const controls = resolvePlaygroundControls(docs, getPlayground(slug), slug);
      const callbacks = collectSyncCallbacks(docs) ?? {};
      const bindings = collectSyncBindings(slug, docs) ?? {};
      for (const [target, names] of Object.entries(callbacks)) {
        for (const callback of names) {
          if (eventOnly.has(`${slug}:${callback}`)) {
            continue;
          }
          const propName = bindings[target]?.[callback];
          expect(propName, `${slug}.${callback}`).toBeDefined();
          const mirror = controls.find((control) => {
            const binding = control.prop;
            if (!binding || (binding.syncName ?? binding.name) !== propName) {
              return false;
            }
            return (
              binding.target === target ||
              binding.target === "*" ||
              target === "*" ||
              binding.target === primaryTargetForDocs(docs)
            );
          });
          expect(mirror?.key, `${slug}.${callback} -> ${propName}`).toBeDefined();
        }
      }
    }
  });

  test("mirrors nested controlled data and object callback ids", () => {
    const docs = componentDocs["confirmation-card"];
    const controls = resolvePlaygroundControls(
      docs,
      getPlayground("confirmation-card"),
      "confirmation-card",
    );
    const items = controls.find((control) => control.key === "data.items");
    expect(items?.prop).toMatchObject({
      name: "data",
      subKey: "items",
      syncName: "items",
      kind: "json",
    });

    const snapshot = extractSnapshotValues(
      "ConfirmationCard",
      {
        data: {
          title: "Book",
          items: [{ id: "rooms", quantity: 7 }],
        },
      },
      controls,
      "ConfirmationCard",
      false,
    );
    expect(snapshot["data.items"]).toBe(`${JSON_PREFIX}[{"id":"rooms","quantity":7}]`);

    const artifactDocs = componentDocs["artifact-panel"];
    expect(collectSyncBindings("artifact-panel", artifactDocs)?.["*"]).toMatchObject({
      onVersionChange: "versionId",
    });
    expect(
      collectSyncBindings("link-pills", componentDocs["link-pills"])?.["*"],
    ).toMatchObject({
      onValueChange: "activeKey",
    });
  });

  test("uses nested object defaults for derived scalar controls", () => {
    const controls = resolvePlaygroundControls(componentDocs["form-card"], undefined);
    const count = controls.find((control) => control.key === "skeleton.count");
    expect(count?.type).toBe("number");
    expect(count?.default).toBe(3);
  });

  test("derives every testable prop from renewal-rings docs and builds overrides", () => {
    const docs = componentDocs["renewal-rings"];
    const controls = resolvePlaygroundControls(docs, undefined);
    const keys = controls.map((control) => control.key);

    expect(keys).toEqual(
      expect.arrayContaining([
        "contracts",
        "loading",
        "skeleton.count",
        "today",
        "horizonMonths",
        "windowDays",
        "noticeSoonDays",
        "maxRings",
        "selectedId",
        "actions",
        "title",
        "subtitle",
        "heading",
        "details",
        "stats",
        "intro",
        "formatValue",
        "formatDate",
        "formatMonth",
        "locale",
      ]),
    );

    const primary = primaryTargetForDocs(docs);
    expect(primary).toBe("RenewalRings");

    const snap = extractSnapshotValues(
      "RenewalRings",
      { today: "2026-11-04", maxRings: 7, selectedId: "northvale" },
      controls,
      primary,
    );
    expect(snap).toMatchObject({
      today: "2026-11-04",
      maxRings: 7,
      selectedId: "northvale",
    });

    const touched = new Set(["horizonMonths", "details", "selectedId", "contracts"]);
    const overrides = buildPlaygroundOverrides(
      "renewal-rings",
      docs,
      controls,
      {
        horizonMonths: 18,
        details: false,
        selectedId: NULL_SENTINEL,
        contracts: "empty",
      },
      touched,
    );

    expect(overrides?.byTarget["*"]).toEqual({
      horizonMonths: { __pg: "value", value: 18 },
      details: { __pg: "value", value: false },
      selectedId: { __pg: "value", value: null },
      contracts: { __pg: "data-preset", preset: "empty" },
    });

    const usage = buildUniversalUsage(
      docs,
      controls,
      {
        horizonMonths: 18,
        details: false,
        selectedId: NULL_SENTINEL,
        contracts: "empty",
      },
      touched,
    );
    expect(usage.hasEdits).toBe(true);
    expect(usage.code).toContain("<RenewalRings");
    expect(usage.code).toContain("horizonMonths={18}");
    expect(usage.code).toContain("details={false}");
    expect(usage.code).toContain("selectedId={null}");
    expect(usage.code).toContain("contracts={[]}");
  });

  test("collects sync callbacks and seeds default props for voice-session", () => {
    const docs = componentDocs["voice-session"];
    const controls = resolvePlaygroundControls(docs, undefined);
    const primary = primaryTargetForDocs(docs);
    expect(primary).toBe("VoiceSession");

    expect(collectSyncCallbacks(docs)?.["*"]).toEqual(
      expect.arrayContaining(["onMutedChange", "onHeldChange", "onVoiceChange"]),
    );

    const mountSnap = extractSnapshotValues(
      "VoiceSession",
      { muted: false, held: false, defaultVoice: "ember", activity: "listening" },
      controls,
      primary,
      true,
    );
    expect(mountSnap).toMatchObject({
      muted: false,
      held: false,
      voice: "ember",
      defaultVoice: "ember",
      activity: "listening",
    });

    const liveSnap = extractSnapshotValues(
      "VoiceSession",
      { muted: true },
      controls,
      primary,
      false,
    );
    expect(liveSnap).toEqual({ muted: true });

    const mutedControl = controls.find((c) => c.key === "muted");
    expect(mutedControl).toBeDefined();
    expect(encodePropValue(true, mutedControl!)).toBe(true);
  });
});
