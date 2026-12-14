import type { Step, Target } from "./player";

/**
 * What a person would do with each component, in order. Components that run a
 * sequence of their own (a streaming answer, a deploy) need none: their demo
 * plays itself when `autoplay` is on. These are for the rest. A variant with
 * its own script is keyed `slug:Variant`; popups are marked so the small card
 * on the home page, which cannot hold them, leaves them out.
 */
/** The same key `times` over, a beat apart. */
const keys = (key: string, times: number, target?: Target, after = 260): Array<Step> => {
  const steps: Array<Step> = [{ key, target, after }];
  for (let i = 1; i < times; i++) {
    steps.push({ key, after });
  }
  return steps;
};

interface Walkthroughs {
  [slug: string]: ReadonlyArray<Step>;
}

export const walkthroughs: Walkthroughs = {
  "action-button": [
    { hover: { sel: "button", text: "Approve" } },
    { click: { sel: "button", text: "Approve" } },
    { hover: { sel: "button", text: "Deny" } },
    { click: { sel: "button", text: "Send" } },
    { click: { sel: "button", text: "Copy usage" } },
    { wait: 700 },
  ],
  "action-menu": [
    { click: { sel: "button", text: "Actions", nth: 0 }, popup: true },
    { wait: 300, popup: true },
    { hover: { sel: '[role="menuitem"]', text: "Regenerate with" }, popup: true },
    { click: { sel: '[role="menuitemradio"]', text: "sonnet-5.5" }, popup: true },
    { click: { sel: '[role="menuitemcheckbox"]', text: "Show reasoning" }, popup: true },
    { key: "Escape", popup: true },
    { hover: { sel: "button", text: "Message actions" } },
  ],
  "agent-avatar": [
    { hover: { sel: "span", text: "IA", nth: 3 } },
    { hover: { sel: "span", text: "AR" } },
    { hover: { sel: "span", text: "JW" } },
    { hover: { sel: "span", text: "MT" } },
    { hover: { sel: "span", text: "OH" } },
  ],
  breadcrumb: [
    { hover: { sel: "a", text: "Documentation" } },
    { hover: { sel: "a", text: "Components", nth: 0 } },
    { click: { sel: "a", text: "Components", nth: 2 } },
    { wait: 600 },
  ],
  "choice-controls": [
    { click: { sel: '[role="switch"]', text: "Off" } },
    { click: { sel: '[role="checkbox"]', text: "Unchecked" } },
    { click: { sel: '[role="checkbox"]', text: "Mixed" } },
    { click: { sel: '[role="radio"]', text: "Small" } },
    { click: { sel: '[role="radio"]', text: "Large" } },
    { click: { sel: '[role="switch"]', text: "On" } },
  ],
  "code-block": [
    { hover: { sel: "button", text: "Wrap lines" } },
    { click: { sel: "button", text: "Wrap lines" } },
    { click: { sel: "button", text: "Copy code" } },
    { wait: 900 },
  ],
  "command-palette": [
    { click: { sel: "button", text: "Search" }, popup: true },
    { type: { sel: "input" }, text: "new", popup: true },
    { key: "ArrowDown", popup: true },
    { key: "ArrowDown", popup: true },
    { key: "Escape", popup: true },
    { key: "Escape", popup: true },
    { hover: { sel: "button", text: "Search" } },
  ],
  "date-field": [
    { click: { sel: "button", text: "Next month" } },
    { click: { sel: "button", text: "Previous month" } },
    { click: { sel: "button", text: "Thursday, November 5, 2026", nth: 0 } },
    { click: { sel: "button", text: "Friday, November 20, 2026", nth: 0 } },
    { wait: 500 },
  ],
  disclosure: [
    { click: { sel: "button", text: "Web search" } },
    { wait: 700 },
    { click: { sel: "button", text: "Database query" } },
    { wait: 700 },
    { click: { sel: "button", text: "Tools used" } },
    { wait: 700 },
  ],
  "dot-histogram": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 7, undefined, 220),
    ...keys("ArrowLeft", 3, undefined, 220),
    { wait: 500 },
  ],
  "empty-state": [
    { hover: { sel: "button", text: "Import" } },
    { hover: { sel: "button", text: "New chat" } },
    { click: { sel: "button", text: "New chat" } },
    { wait: 600 },
  ],
  field: [
    { type: { sel: "input", nth: 0 }, text: "release-notes" },
    { click: { sel: "button", text: "Pick a date" } },
    { key: "Escape" },
    { type: { sel: "input", nth: 1 }, text: "-ok-key-1234" },
    { click: { sel: "button", text: "Search" } },
    { wait: 400 },
  ],
  "json-viewer": [
    { click: { sel: "button", text: "customer", nth: 0 } },
    { click: { sel: "button", text: "customer", nth: 0 } },
    { click: { sel: "button", text: "Copy value of $.id" } },
    { type: { sel: "input[type=search]" }, text: "email" },
    { wait: 900 },
    { click: { sel: "button", text: "Collapse all" } },
    { click: { sel: "button", text: "Expand all" } },
  ],
  "key-hint": [
    { hover: { sel: "kbd", nth: 0 } },
    { hover: { sel: "kbd", nth: 2 } },
    { hover: { sel: "kbd", nth: 5 } },
    { hover: { sel: "kbd", nth: 8 } },
    { wait: 400 },
  ],
  "link-pills": [
    { click: { sel: "a", text: "AI product" } },
    { click: { sel: "a", text: "Charts" } },
    { click: { sel: "a", text: "Forms" } },
    { click: { sel: "a", text: "All" } },
  ],
  link: [
    { hover: { sel: "a", text: "Browse components" } },
    { hover: { sel: "a", text: "External guide" } },
    { hover: { sel: "a", text: "Action Button", nth: 0 } },
    { hover: { sel: "a", text: "Previous" } },
    { hover: { sel: "a", text: "Next" } },
  ],
  "list-row": [
    { click: { sel: "button", text: "Members" } },
    { click: { sel: "button", text: "Notifications" } },
    { click: { sel: "button", text: "Usage" } },
    { click: { sel: "button", text: "API" } },
    { click: { sel: "button", text: "General" } },
  ],
  loader: [
    { hover: { sel: "svg", nth: 0 } },
    { hover: { sel: "svg", nth: 2 } },
    { hover: { sel: "svg", nth: 3 } },
    { wait: 1800 },
  ],
  "loading-skeleton": [
    { hover: { sel: "[class*=animate]", nth: 1 } },
    { hover: { sel: "[class*=animate]", nth: 4 } },
    { wait: 2200 },
  ],
  "mirror-strips": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 6, undefined, 240),
    ...keys("ArrowDown", 2, undefined, 300),
    ...keys("ArrowLeft", 3, undefined, 240),
  ],
  "modal-sheet": [
    { click: { sel: "button", text: "Share" }, popup: true },
    { wait: 900, popup: true },
    { key: "Escape", popup: true },
    { hover: { sel: "button", text: "Share" } },
  ],
  "popover-panel": [
    { click: { sel: "button", text: "Model details" }, popup: true },
    { wait: 1000, popup: true },
    { key: "Escape", popup: true },
    { hover: { sel: "button", text: "Model details" } },
  ],
  "radial-dots": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 8, undefined, 220),
    ...keys("ArrowLeft", 3, undefined, 220),
  ],
  "range-slider": [
    { click: { sel: '[role="slider"]', nth: 0 } },
    ...keys("ArrowRight", 6, undefined, 160),
    { click: { sel: '[role="slider"]', nth: 1 } },
    ...keys("ArrowLeft", 5, undefined, 160),
    { click: { sel: '[role="slider"]', nth: 2 } },
    ...keys("ArrowLeft", 5, undefined, 160),
  ],
  "scroll-area": [
    { scroll: '[role="region"]', by: 120 },
    { wait: 900 },
    { scroll: '[role="region"]', by: -120 },
    { wait: 700 },
  ],
  "segmented-control": [
    { click: { sel: '[role="radio"]', text: "Act" } },
    { click: { sel: '[role="radio"]', text: "Ask" } },
    { click: { sel: '[role="radio"]', text: "Plan" } },
  ],
  "select-field": [
    { click: { sel: '[role="combobox"]', nth: 0 }, popup: true },
    { hover: { sel: '[role="option"]', text: "sonnet" }, popup: true },
    { click: { sel: '[role="option"]', text: "sonnet" }, popup: true },
    { click: { sel: '[role="combobox"]', nth: 1 }, popup: true },
    { click: { sel: '[role="option"]', nth: 1 }, popup: true },
    { wait: 500 },
  ],
  "sidebar-nav": [
    { click: { sel: "button", text: "Getting started" } },
    { click: { sel: "button", text: "Getting started" } },
    { hover: { sel: "a", text: "Action Button" } },
    { click: { sel: "a", text: "Tab Panels" } },
    { click: { sel: "button", text: "Conversation" } },
    { click: { sel: "button", text: "Conversation" } },
  ],
  "source-list": [
    { hover: { sel: "button", text: "Source 3" } },
    { hover: { sel: "button", text: "Source 2" } },
    { hover: { sel: "a", text: "Static exports" } },
    { hover: { sel: "a", text: "Custom headers" } },
    { wait: 400 },
  ],
  "status-pill": [
    { hover: { sel: "span", text: "Queued", nth: 0 } },
    { hover: { sel: "span", text: "Running", nth: 0 } },
    { hover: { sel: "span", text: "Done", nth: 0 } },
    { hover: { sel: "span", text: "Failed", nth: 0 } },
    { hover: { sel: "span", text: "Needs review", nth: 0 } },
  ],
  surface: [
    { hover: { sel: "*", text: "Shell", nth: 3 } },
    { hover: { sel: "*", text: "Panel", nth: 3 } },
    { hover: { sel: "*", text: "Inset", nth: 3 } },
    { wait: 400 },
  ],
  "tab-panels": [
    { click: { sel: '[role="tab"]', text: "Sources" } },
    { click: { sel: '[role="tab"]', text: "Steps" } },
    { hover: { sel: '[role="tab"]', text: "Raw" } },
    { click: { sel: '[role="tab"]', text: "Answer" } },
  ],
  "table-of-contents": [
    { click: { sel: "a", text: "Usage" }, page: true },
    { wait: 700 },
    { click: { sel: "a", text: "Accessibility" }, page: true },
    { wait: 700 },
    { click: { sel: "a", text: "Overview" }, page: true },
    { hover: { sel: "a", text: "API" } },
  ],
  "text-field": [
    { click: { sel: "button", text: "Clear search" } },
    { type: { sel: "input[type=search]" }, text: "release" },
    { type: { sel: "input", nth: 1 }, text: "-notes-v2" },
    { type: { sel: "textarea" }, text: " and keep code in backticks." },
  ],
  "tooltip-hint": [
    { hover: { sel: "button", text: "Good answer" }, popup: true },
    { hover: { sel: "button", text: "Bad answer" }, popup: true },
    { hover: { sel: "button", text: "Copy" }, popup: true },
    { hover: { sel: "button", text: "Regenerate" }, popup: true },
    { wait: 500 },
  ],
  "diverging-bars": [
    { hover: { sel: "button", text: "Endpoint" } },
    { click: { sel: "button", text: "Cloud" } },
    { click: { sel: "button", text: "Escalated" } },
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 5, undefined, 240),
    ...keys("ArrowLeft", 2, undefined, 240),
  ],
  "iso-bars": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 8, undefined, 220),
    ...keys("ArrowLeft", 3, undefined, 220),
  ],
  "match-field": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 6, undefined, 240),
    ...keys("ArrowLeft", 2, undefined, 240),
  ],
  "radar-chart": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 6, undefined, 240),
    ...keys("ArrowLeft", 2, undefined, 240),
  ],
  "attachment-preview": [
    { hover: { sel: "button", text: "Open onboarding-de.png" } },
    { hover: { sel: "button", text: "Open plan-picker.png" } },
    { click: { sel: "button", text: "Remove glossary.csv" } },
    { click: { sel: "button", text: "Remove e2e-report.pdf" } },
  ],
  "prompt-suggestions": [
    { hover: { sel: "button", text: "Localize the onboarding flow" } },
    { hover: { sel: "button", text: "Chart last month" } },
    { hover: { sel: "button", text: "Draft the 2.4 release email" } },
    { click: { sel: "button", text: "Find unused feature flags" } },
  ],
  "blast-radius": [
    { click: { sel: '[role="group"]' } },
    ...keys("ArrowRight", 5, undefined, 260),
    ...keys("ArrowDown", 2, undefined, 300),
    ...keys("ArrowLeft", 3, undefined, 260),
  ],
  "result-carousel": [
    { click: { sel: "button", text: "Next results" } },
    { click: { sel: "button", text: "Next results" } },
    { click: { sel: "button", text: "Previous results" } },
    { hover: { sel: "button", text: "Book", nth: 0 } },
    { click: { sel: "button", text: "Book", nth: 0 } },
  ],
  "user-message": [
    { hover: { sel: "button", text: "Edit message" } },
    { click: { sel: "button", text: "Copy message" } },
    { wait: 800 },
  ],
  "data-table": [
    { click: { sel: "button", text: "MRR" } },
    { click: { sel: "button", text: "Customer" } },
    { type: { sel: "input[type=search]" }, text: "Ops" },
    { wait: 700 },
    { click: { sel: "button", text: "Copy as CSV" } },
  ],
  "file-changes": [
    { click: { sel: '[role="radio"]', text: "Revert", nth: 0 } },
    { click: { sel: '[role="radio"]', text: "Keep", nth: 0 } },
    { click: { sel: '[role="radio"]', text: "Revert", nth: 1 } },
    { click: { sel: "button", text: "Apply" } },
  ],
  "memory-panel": [
    { click: { sel: '[role="radio"]', text: "Project" } },
    { click: { sel: '[role="radio"]', text: "User" } },
    { type: { sel: "input[type=search]" }, text: "pnpm" },
    { wait: 600 },
    { hover: { sel: "button", text: "Forget" } },
  ],
  "message-branches": [
    { click: { sel: "button", text: "Previous version" } },
    { click: { sel: "button", text: "Next version" } },
    { click: { sel: "button", text: "Regenerate response" } },
    { wait: 900 },
  ],
  "renewal-rings": [
    { hover: { sel: '[role="button"]', nth: 1 } },
    { click: { sel: '[role="button"]', nth: 2 } },
    { hover: { sel: "button", text: "Draft notice" } },
    { click: { sel: "button", text: "Remind me" } },
  ],
  "tool-call-block": [
    { click: { sel: "button", text: "web.search" } },
    { wait: 600 },
    { click: { sel: "button", text: "Copy arguments" } },
    { wait: 600 },
  ],
};
