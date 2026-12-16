import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import React from "react";
import { renderToString } from "react-dom/server";
import packageJson from "../../package.json" with { type: "json" };
import { Menu } from "@registry/action-menu/action-menu.tsx";
import {
  Checkbox,
  Radio,
  RadioGroup,
  Switch,
} from "@registry/choice-controls/choice-controls.tsx";
import { ColorPicker } from "@registry/color-picker/color-picker.tsx";
import { Accordion, Collapsible } from "@registry/disclosure/disclosure.tsx";
import { Dialog, Sheet } from "@registry/modal-sheet/modal-sheet.tsx";
import { Popover } from "@registry/popover-panel/popover-panel.tsx";
import { ProgressBar, SegmentedBar } from "@registry/progress-bar/progress-bar.tsx";
import { Slider } from "@registry/range-slider/range-slider.tsx";
import { Segmented } from "@registry/segmented-control/segmented-control.tsx";
import { Combobox, Select } from "@registry/select-field/select-field.tsx";
import { Tab, TabList, TabPanel, Tabs } from "@registry/tab-panels/tab-panels.tsx";
import { Tooltip } from "@registry/tooltip-hint/tooltip-hint.tsx";

type RegistryItems = {
  items: Array<{ name: string; dependencies?: Array<unknown> }>;
};

function hasRegistryItems(value: unknown): value is RegistryItems {
  return (
    !!value &&
    typeof value === "object" &&
    "items" in value &&
    Array.isArray(value.items) &&
    value.items.every(
      (item) =>
        !!item &&
        typeof item === "object" &&
        "name" in item &&
        typeof item.name === "string",
    )
  );
}

const migrated = [
  "action-menu",
  "choice-controls",
  "color-picker",
  "command-palette",
  "sidebar-nav",
  "disclosure",
  "modal-sheet",
  "popover-panel",
  "progress-bar",
  "range-slider",
  "segmented-control",
  "select-field",
  "tab-panels",
  "tooltip-hint",
  "clause-playbook",
  "tone-rewrite",
  "voice-session",
  "scroll-area",
];

describe("ui-sdk integration", () => {
  test("migrated registry sources no longer depend on Radix selectors or imports", () => {
    for (const slug of migrated) {
      const source = readFileSync(`registry/${slug}/${slug}.tsx`, "utf8");
      expect(source, slug).not.toContain("radix-ui");
      expect(source, slug).not.toContain("--radix-");
      expect(source, slug).not.toContain("data-[state=");
      expect(source, slug).not.toContain("forceMount");
    }
  });

  test("registry metadata pins react and core together", () => {
    const parsed: unknown = JSON.parse(readFileSync("registry.json", "utf8"));
    if (!hasRegistryItems(parsed)) {
      throw new Error("registry.json has no items");
    }
    const items = parsed.items;
    const react = `@ui-sdk/react@${packageJson.dependencies["@ui-sdk/react"]}`;
    const core = `@ui-sdk/core@${packageJson.dependencies["@ui-sdk/core"]}`;
    for (const slug of migrated) {
      const item = items.find((entry) => entry.name === slug);
      const dependencies = Array.isArray(item?.dependencies) ? item.dependencies : [];
      expect(dependencies, slug).toContain(react);
      expect(dependencies, slug).toContain(core);
    }
  });

  test("selection, disclosure, input and meter primitives server-render deterministically", () => {
    const fixture = (
      <>
        <ProgressBar value={40} label="Upload progress" />
        <SegmentedBar
          segments={[{ id: "used", value: 30, label: "Used", color: "#0071e3" }]}
          max={100}
          label="Quota"
        />
        <Segmented
          label="View"
          defaultValue="list"
          options={[
            { value: "list", label: "List" },
            { value: "grid", label: "Grid" },
          ]}
        />
        <Switch defaultChecked label="Enabled" />
        <Checkbox defaultChecked="mixed" label="Choose all" />
        <RadioGroup label="Mode" defaultValue="a">
          <Radio value="a" label="A" />
          <Radio value="b" label="B" />
        </RadioGroup>
        <Tabs defaultValue="one">
          <TabList label="Sections">
            <Tab value="one">One</Tab>
            <Tab value="two">Two</Tab>
          </TabList>
          <TabPanel value="one">First</TabPanel>
          <TabPanel value="two">Second</TabPanel>
        </Tabs>
        <Accordion
          defaultValue={["item"]}
          items={[{ id: "item", title: "Item", content: "Content" }]}
        />
        <Collapsible title="Details" defaultOpen>
          Details
        </Collapsible>
        <Slider label="Range" defaultValue={[20, 80]} min={0} max={100} />
        <ColorPicker value="#1f63e6" />
      </>
    );
    const render = () => renderToString(fixture);
    const html = render();
    expect(html).toBe(render());
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("NaN");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('role="meter"');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('role="switch"');
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="slider"');
    expect(html).toContain("Color: #1f63e6");
  });

  test("open popup primitives server-render their content and relationships deterministically", () => {
    const fixture = (
      <>
        <Tooltip content="Hint">
          <button type="button">Trigger</button>
        </Tooltip>
        <Popover open trigger={<button type="button">Open</button>} title="Details">
          Popover body
        </Popover>
        <Dialog open title="Edit" description="Dialog description">
          Dialog body
        </Dialog>
        <Sheet open title="Settings" side="start">
          Sheet body
        </Sheet>
        <Menu
          open
          trigger={<button type="button">Actions</button>}
          groups={[{ items: [{ id: "copy", label: "Copy" }] }]}
        />
        <Select
          label="Role"
          defaultValue="editor"
          options={[
            { value: "viewer", label: "Viewer" },
            { value: "editor", label: "Editor" },
          ]}
        />
        <Combobox
          label="Framework"
          value="next"
          options={[{ value: "next", label: "Next.js" }]}
        />
      </>
    );
    const render = () => renderToString(fixture);
    const html = render();
    expect(html).toBe(render());
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("NaN");
    expect(html).toContain("Popover body");
    expect(html).toContain("Dialog body");
    expect(html).toContain("Sheet body");
    expect(html).toContain("Copy");
    expect(html).toContain('role="dialog"');
    expect(html).toContain('role="menu"');
    expect(html).toContain('role="combobox"');
  });
});
