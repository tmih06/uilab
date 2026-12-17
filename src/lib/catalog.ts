export const categories = [
  { id: "foundations", name: "Foundations" },
  { id: "conversation", name: "Conversation" },
  { id: "tools", name: "Tools & Approvals" },
  { id: "generative", name: "Interactive Answers" },
  { id: "planning", name: "Planning & Execution" },
  { id: "observability", name: "Observability" },
  { id: "usage", name: "Settings & Usage" },
] as const;

export type CategoryId = (typeof categories)[number]["id"];

export const componentTags = [
  {
    id: "reusable",
    name: "Reusable",
    group: "reuse",
    description: "Generic primitives and displays that fit many kinds of products.",
  },
  {
    id: "ai",
    name: "AI product",
    group: "reuse",
    description: "Opinionated building blocks for chat, agent and AI developer products.",
  },
  {
    id: "scenario",
    name: "Scenario-specific",
    group: "reuse",
    description:
      "Narrow jobs and domain-specific workflows, best used as starting points.",
  },
  {
    id: "layout",
    name: "Layout",
    group: "pattern",
    description: "Structure, rhythm and disclosure.",
  },
  {
    id: "input",
    name: "Input",
    group: "pattern",
    description: "Controls, fields, pickers and forms.",
  },
  {
    id: "overlay",
    name: "Overlay",
    group: "pattern",
    description: "Floating panels, menus, dialogs and sheets.",
  },
  {
    id: "feedback",
    name: "Feedback",
    group: "pattern",
    description: "Status, progress, notifications and response affordances.",
  },
  {
    id: "data",
    name: "Data",
    group: "pattern",
    description: "Structured data display and inspection.",
  },
  {
    id: "chart",
    name: "Chart",
    group: "pattern",
    description: "Quantitative and comparative visualizations.",
  },
  {
    id: "messaging",
    name: "Messaging",
    group: "pattern",
    description: "Chat, voice, citations and conversation artifacts.",
  },
  {
    id: "agentic",
    name: "Agentic",
    group: "pattern",
    description: "Agent runs, tools, memory, approvals and orchestration.",
  },
  {
    id: "loading",
    name: "Loading",
    group: "pattern",
    description: "Dedicated loaders and placeholder primitives.",
  },
] as const;

export type ComponentTag = (typeof componentTags)[number];
export type ComponentTagId = ComponentTag["id"];
export type ReuseTagId = Extract<ComponentTag, { group: "reuse" }>["id"];
export type PatternTagId = Extract<ComponentTag, { group: "pattern" }>["id"];

export type CatalogEntry = {
  slug: string;
  name: string;
  description: string;
  category: CategoryId;
  tags: [ReuseTagId, PatternTagId, ...Array<PatternTagId>];
  /** Variant names shown in the preview switcher; the first is the default. */
  variants: Array<string>;
  /** `planned` entries show in nav but have no preview yet. */
  status: "ready" | "planned";
  /** Release date (YYYY-MM-DD); dated entries lead the home grid, newest first. */
  added?: string;
  /** Lays out right to left under `dir="rtl"`. */
  rtl?: boolean;
  /** Phone preview sheet start when the person has not chosen one; canvas-first pages use peek. */
  mobileControlsSnap?: "peek" | "half" | "tall";
  /** The component owns canvas pan/zoom/selection, so the preview workbench stays passive. */
  canvasWorkspace?: boolean;
};

export const catalog: Array<CatalogEntry> = [
  {
    slug: "surface",
    name: "Surface",
    description:
      "Shell, Panel, Inset, IconTile and ShellHeader — the borderless layers every component is framed with.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Layers", "Headers"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "design-board",
    name: "Design Board",
    description:
      "A Figma-like infinite canvas for arranging full project artboards composed from registry components.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Dashboard", "Empty", "Skeleton"],
    status: "ready",
    added: "2026-12-17",
    mobileControlsSnap: "peek",
    canvasWorkspace: true,
  },
  {
    slug: "field",
    name: "Field",
    description:
      "The base brick for inputs and field-shaped triggers, with label, description and error wiring.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Controls", "Bricks"],
    status: "ready",
    added: "2026-11-30",
    rtl: true,
  },
  {
    slug: "list-row",
    name: "List Row",
    description:
      "The base brick for menu items and navigation links: rows and pills with one highlight.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Rows"],
    status: "ready",
    added: "2026-11-30",
    rtl: true,
  },
  {
    slug: "scroll-area",
    name: "Scroll Area",
    description:
      "The base brick for scrolling regions: a solid frame with a scrollbar clear of its corners.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-30",
    rtl: true,
  },
  {
    slug: "action-button",
    name: "Action Button",
    description:
      "Primary, secondary, quiet and danger buttons in two sizes, with icons, loading and icon-only buttons.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Variants", "States"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "choice-controls",
    name: "Choice Controls",
    description:
      "Switch, borderless Checkbox with a mixed state, and a RadioGroup with arrow-key navigation.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Controls", "With labels"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "status-pill",
    name: "Status Pill",
    description:
      "Tinted status pills in five tones with icon or dot, plus a mono Tag for models, branches and transports.",
    category: "foundations",
    tags: ["reusable", "feedback"],
    variants: ["Tones", "Tags"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "segmented-control",
    name: "Segmented Control",
    description:
      "Radio-style segmented switch with a sliding active pill that jumps instantly from the keyboard.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Default", "Sizes"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "progress-bar",
    name: "Progress Bar",
    description:
      "Progress and meter bars in five tones with optional stripes, plus a stacked SegmentedBar.",
    category: "foundations",
    tags: ["reusable", "feedback"],
    variants: ["Bars", "Segmented"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "text-morph",
    name: "Text Morph",
    description:
      "Text that morphs only the characters that changed; numbers move by place value.",
    category: "foundations",
    tags: ["reusable", "data"],
    variants: ["Text", "Currency"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "text-field",
    name: "Text Field",
    description:
      "Borderless TextField, SearchField with clear and TextArea, with label, description and error wiring.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Fields", "States"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "tooltip-hint",
    name: "Tooltip",
    description:
      "Hint anchored to its trigger: scales in from the trigger side, opens instantly once one is warm.",
    category: "foundations",
    tags: ["reusable", "overlay", "feedback"],
    variants: ["Default", "Placement"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "action-menu",
    name: "Action Menu",
    description:
      "Dropdown and right-click menus — items with icons and shortcuts, submenus, checkable items and a destructive group.",
    category: "foundations",
    tags: ["reusable", "overlay", "input"],
    variants: ["Dropdown", "Context"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "popover-panel",
    name: "Popover Panel",
    description:
      "A panel anchored to its trigger — grows from it, closes on outside click or Esc, keeps focus inside.",
    category: "foundations",
    tags: ["reusable", "overlay"],
    variants: ["Default", "Form"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "modal-sheet",
    name: "Modal Sheet",
    description:
      "Centered dialog and edge sheet (drawer) — focus trap, scroll lock, Esc and backdrop to close.",
    category: "foundations",
    tags: ["reusable", "overlay"],
    variants: ["Dialog", "Sheet"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "toast",
    name: "Toast",
    description:
      "Spring-physics notifications that morph in place, with actions, progress, sounds and a styling playground.",
    category: "foundations",
    tags: ["reusable", "feedback", "overlay"],
    variants: ["Default", "Playground", "Actions", "Progress", "Behavior"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "select-field",
    name: "Select Field",
    description:
      "Select and searchable combobox — options with icons and hints, groups, keyboard typeahead.",
    category: "foundations",
    tags: ["reusable", "input", "overlay"],
    variants: ["Select", "Combobox"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "tab-panels",
    name: "Tab Panels",
    description:
      "Tabs with panels — sliding indicator, keyboard navigation, lazy panels and counts.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Default", "Pills"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "disclosure",
    name: "Disclosure",
    description:
      "Accordion and single collapsible sections with smooth height animation.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Accordion", "Single"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "agent-avatar",
    name: "Agent Avatar",
    description:
      "Winkfold avatars for agents and people — 118 deterministic SVG characters, photo fallback, presence and stacked groups.",
    category: "foundations",
    tags: ["reusable", "data"],
    variants: ["Playground", "Group"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "loading-skeleton",
    name: "Loading Skeleton",
    description: "Placeholders for answers, lists and cards while they load.",
    category: "foundations",
    tags: ["reusable", "loading"],
    variants: ["Message", "Cards"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "range-slider",
    name: "Range Slider",
    description:
      "Single and range sliders with steps, marks and value labels — for temperature, length, budgets.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Single", "Range"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "color-picker",
    name: "Color Picker",
    description:
      "A color field with a matching popup panel — hue, saturation and lightness sliders, hex input and preset swatches.",
    category: "foundations",
    tags: ["reusable", "input", "overlay"],
    variants: ["Default", "Swatch", "Custom presets"],
    status: "ready",
    added: "2026-12-17",
    rtl: true,
  },
  {
    slug: "key-hint",
    name: "Key Hint",
    description:
      "Keyboard shortcut hints that adapt to the platform — Cmd on Mac, Ctrl elsewhere.",
    category: "foundations",
    tags: ["reusable", "feedback"],
    variants: ["Keys", "Inline"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "loader",
    name: "Loader",
    description:
      "Spinner and thinking indicators in a few sizes, with an accessible label.",
    category: "foundations",
    tags: ["reusable", "loading", "feedback"],
    variants: ["Spinner", "Thinking"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "empty-state",
    name: "Empty State",
    description: "Empty, no-results and error states with an icon, message and actions.",
    category: "foundations",
    tags: ["reusable", "feedback"],
    variants: ["Empty", "Error"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "date-field",
    name: "Date Field",
    description:
      "Calendar and date picker — month grid, ranges, keyboard navigation and min / max.",
    category: "foundations",
    tags: ["reusable", "input", "overlay"],
    variants: ["Calendar", "Picker"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "drop-zone",
    name: "Drop Zone",
    description:
      "Drag-and-drop file target for a chat — accepts types and size limits, shows why a file was rejected.",
    category: "foundations",
    tags: ["reusable", "input"],
    variants: ["Default", "Overlay"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "model-picker",
    name: "Model Picker",
    description:
      "Model choice as a real comparison — search, providers, speed, price and context bars, capability badges, and what this chat would cost.",
    category: "conversation",
    tags: ["ai", "input", "data"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-16",
    rtl: true,
  },
  {
    slug: "voice-session",
    name: "Voice Session",
    description:
      "Voice mode of a chat — live level bars, a word-by-word transcript, barge-in marks, and mute, hold, voice and end controls.",
    category: "conversation",
    tags: ["ai", "messaging", "input"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-16",
    rtl: true,
  },
  {
    slug: "streaming-message",
    name: "Streaming Message",
    description:
      "Assistant message with token streaming, collapsible reasoning, citation chips and copy / retry actions.",
    category: "conversation",
    tags: ["ai", "messaging"],
    variants: ["Default", "Reasoning", "Error", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "agent-status",
    name: "Agent Status",
    description:
      "Live activity line for a working agent — current step, rotating detail, elapsed time and a stop action.",
    category: "conversation",
    tags: ["ai", "agentic", "feedback"],
    variants: ["Line", "Steps", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "message-branches",
    name: "Message Branches",
    description:
      "Switch between regenerated answers and edited prompts — arrows, a branch map, and direction-aware swaps.",
    category: "conversation",
    tags: ["ai", "messaging"],
    variants: ["Inline", "Map", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "response-feedback",
    name: "Response Feedback",
    description:
      "Thumbs up or down under an answer; a down vote opens reason chips and a note, then settles into a thank-you.",
    category: "conversation",
    tags: ["ai", "feedback", "input"],
    variants: ["Inline", "Detailed"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "agent-composer",
    name: "Agent Composer",
    description:
      "Prompt input with Ask / Plan / Act modes, a context tray with token counts and messages that queue while the agent works.",
    category: "conversation",
    tags: ["ai", "messaging", "input"],
    variants: ["Default", "Minimal"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "agent-question",
    name: "Agent Question",
    description:
      "Agent asks with choice cards, marks its own suggestion and reason, and accepts a pick, several picks or free text.",
    category: "conversation",
    tags: ["ai", "messaging", "input"],
    variants: ["Single", "Multiple", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "tool-approval-queue",
    name: "Tool Approval Queue",
    description:
      "Triage pending tool calls by risk: select several, grant once, for the session or always, and undo from the resolved log.",
    category: "tools",
    tags: ["ai", "agentic", "input"],
    variants: ["Grouped", "Flat", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "tool-call-block",
    name: "Tool Call Block",
    description:
      "Inline chat card for a tool call: name, collapsible JSON args, status, duration and a result preview.",
    category: "tools",
    tags: ["ai", "agentic", "data"],
    variants: ["Inline", "In chat", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "file-changes",
    name: "File Changes",
    description:
      "Split review: a file tree on one side, hunks on the other — keep or revert each hunk, then apply the result.",
    category: "tools",
    tags: ["ai", "agentic", "data"],
    variants: ["Split", "Stacked", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "terminal-output",
    name: "Terminal Output",
    description:
      "Streaming command output with stdout / stderr lines, exit status, duration, copy and stop.",
    category: "tools",
    tags: ["ai", "agentic", "data"],
    variants: ["Streaming", "Failed", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "mcp-servers",
    name: "MCP Servers",
    description:
      "Connected MCP servers with status, auth prompts and reconnect — expand one to switch individual tools on or off.",
    category: "tools",
    tags: ["ai", "agentic", "data"],
    variants: ["Servers", "Tools", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "background-agents",
    name: "Background Agents Panel",
    description:
      "Agents working in the background as a grid of live tiles or a compact dock that expands into the selected agent.",
    category: "planning",
    tags: ["ai", "agentic", "data"],
    variants: ["Grid", "Dock", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "checkpoint-timeline",
    name: "Checkpoint Timeline",
    description:
      "Checkpoints the agent made along the way — scrub through turns, see what changed, restore to any point.",
    category: "planning",
    tags: ["ai", "agentic", "data"],
    variants: ["Timeline", "Compact", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "run-trace",
    name: "Run Trace",
    description:
      "Flame graph of an agent run with click-to-zoom spans, plus a breakdown of where time, tokens and cost went.",
    category: "observability",
    tags: ["ai", "agentic", "data", "chart"],
    variants: ["Flame", "Breakdown", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "eval-results",
    name: "Eval Results",
    description:
      "An eval run as a grid of cases — pass, fail or regressed vs the baseline — with per-case input, expected and actual.",
    category: "observability",
    tags: ["ai", "agentic", "data"],
    variants: ["Grid", "Compare", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "lap-timer",
    name: "Lap Timer",
    description:
      "A pipeline run as a stopwatch — the hand sweeps through each stage's sector, with splits and the delta against the best lap.",
    category: "observability",
    tags: ["scenario", "chart"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-09",
    rtl: true,
  },
  {
    slug: "eval-race",
    name: "Eval Race",
    description:
      "Models racing through an eval set on an oval track — one lap per batch of cases, with standings, gaps and the fastest lap.",
    category: "observability",
    tags: ["scenario", "chart", "agentic"],
    variants: ["Race", "Standings", "Skeleton"],
    status: "ready",
    added: "2026-11-09",
    rtl: true,
  },
  {
    slug: "tool-call-graph",
    name: "Tool Call Graph",
    description:
      "An agent fanned out to the tools it calls — calls, latency and error rate per edge, with the hottest path picked out.",
    category: "observability",
    tags: ["ai", "agentic", "chart", "data"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-10",
    rtl: true,
  },
  {
    slug: "deploy-timeline",
    name: "Deploy Timeline",
    description:
      "Prompt and model versions on a timeline over the eval score they shipped with — regressions, rollbacks and the live canary.",
    category: "observability",
    tags: ["scenario", "data", "agentic"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-10",
    rtl: true,
  },
  {
    slug: "tone-rewrite",
    name: "Tone Rewrite",
    description:
      "An AI rewrite of a selection — prompt, model and length, a Formal–Casual × Brief–Detailed tone pad, a streamed result and Replace or Insert.",
    category: "generative",
    tags: ["ai", "agentic", "input"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-13",
    rtl: true,
  },
  {
    slug: "inbox-cleanup",
    name: "Inbox Cleanup",
    description:
      "An agent's answer on which newsletters to drop — senders on a volume × opens scatter, an unsubscribe zone you can resize and a checklist to act on.",
    category: "generative",
    tags: ["scenario", "chart", "input"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-13",
    rtl: true,
  },
  {
    slug: "clause-playbook",
    name: "Clause Playbook",
    description:
      "An agent's negotiation playbook for one clause — market spread, walk-away, fallback and preferred zones on a two-handle track.",
    category: "generative",
    tags: ["scenario", "input", "data"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-12",
    rtl: true,
  },
  {
    slug: "renewal-rings",
    name: "Renewal Rings",
    description:
      "Contract renewals on a 12-month clock — one ring per contract, with the notice window hatched and the next deadline picked out.",
    category: "generative",
    tags: ["scenario", "chart"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-12",
    rtl: true,
  },
  {
    slug: "delivery-heatmap",
    name: "Delivery Heatmap",
    description:
      "Webhook attempts by endpoint and hour — volume as bar height, failing hours picked out, with a dot-column total on top.",
    category: "observability",
    tags: ["scenario", "chart"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-11",
    rtl: true,
  },
  {
    slug: "message-log",
    name: "Message Log",
    description:
      "Webhook events over the last hour as a dot timeline you can brush, a filterable log below, and each attempt with its response body.",
    category: "observability",
    tags: ["scenario", "data"],
    variants: ["Default", "Skeleton"],
    status: "ready",
    added: "2026-11-11",
    rtl: true,
  },
  {
    slug: "context-window-meter",
    name: "Context Window Meter",
    description:
      "Token usage by segment — system, history, files, tools — with a near-limit warning and a compact action.",
    category: "usage",
    tags: ["ai", "agentic", "data", "feedback"],
    variants: ["Card", "Inline", "Near limit", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "memory-panel",
    name: "Memory Panel",
    description:
      "What the agent remembers about the user and project — search, scopes, inline edit and forget.",
    category: "usage",
    tags: ["ai", "agentic", "data", "input"],
    variants: ["Panel", "Compact", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "usage-summary",
    name: "Usage Summary",
    description: "Tokens and cost over time, split by model, against a monthly budget.",
    category: "usage",
    tags: ["ai", "data", "chart"],
    variants: ["Week", "Month", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "rate-limits",
    name: "Rate Limits",
    description:
      "Requests and tokens per minute as refilling buckets, with a retry-after countdown and queued calls when throttled.",
    category: "usage",
    tags: ["ai", "data", "feedback"],
    variants: ["Healthy", "Throttled", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "chat-thread",
    name: "Chat Thread",
    description:
      "The conversation itself — user and assistant turns, grouping, date dividers, unread marker and a jump-to-latest pill.",
    category: "conversation",
    tags: ["ai", "messaging"],
    variants: ["Default", "Dense", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "user-message",
    name: "User Message",
    description:
      "A sent prompt with attachments, edit-in-place and resend, copy, and a delivery state.",
    category: "conversation",
    tags: ["ai", "messaging"],
    variants: ["Default", "With attachments", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "conversation-list",
    name: "Conversation List",
    description:
      "Chat history for a sidebar — search, pinned and dated groups, rename inline, archive and delete with undo.",
    category: "conversation",
    tags: ["ai", "messaging", "layout"],
    variants: ["Sidebar", "Compact", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "prompt-suggestions",
    name: "Prompt Suggestions",
    description: "Starter prompts for an empty chat and follow-up chips under an answer.",
    category: "conversation",
    tags: ["ai", "messaging", "input"],
    variants: ["Cards", "Chips", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "attachment-preview",
    name: "Attachment Preview",
    description:
      "Images and files attached to a prompt — thumbnails, type and size, upload progress, retry and remove.",
    category: "conversation",
    tags: ["ai", "messaging", "data"],
    variants: ["Grid", "Uploading", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "code-block",
    name: "Code Block",
    description:
      "Code in an answer — filename, language, line numbers, wrap toggle, copy and collapse for long snippets.",
    category: "conversation",
    tags: ["reusable", "data"],
    variants: ["Default", "Long", "Highlighted", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "source-list",
    name: "Source List",
    description:
      "Citations behind an answer — numbered footnotes with hover previews and a panel of every source used.",
    category: "conversation",
    tags: ["ai", "messaging", "data"],
    variants: ["Footnotes", "Panel", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "chart-card",
    name: "Chart Card",
    description:
      "A chart the agent answers with — bar, line, area or donut, with tooltips, legend toggles and animated data.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Bar", "Line", "Area", "Donut", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "dot-histogram",
    name: "Dot Histogram",
    description:
      "A distribution as stacked dots — every sample visible, median and p95 marked, samples past a limit such as a timeout flagged.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Latency", "Tokens", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "tick-gauge",
    name: "Tick Gauge",
    description:
      "A meter drawn as ticks around an arc, with a target marker and the shortfall to it in red — success rates, SLOs, budgets.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Below SLO", "Healthy", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "mirror-strips",
    name: "Mirror Strips",
    description:
      "Rows of dot strips with two series mirrored around a line — compare rounds or weeks on one axis, with pinned columns and notes.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Contract", "Pull requests", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "radial-dots",
    name: "Radial Dots",
    description:
      "A cycle as rings of dots — hours of the day or days of the week, stacked by series, with the headline in the middle.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Runs by hour", "By weekday", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "match-field",
    name: "Match Field",
    description:
      "A fit field — candidates, bots or options placed by score around a centre, grouped into sectors, with threshold rings.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Candidates", "Bots", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "radar-chart",
    name: "Radar Chart",
    description:
      "Scores across several axes as a polygon, with a dashed bar to meet and each member's values as dots on the spokes.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Team skills", "Model eval", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "diverging-bars",
    name: "Diverging Bars",
    description:
      "Stacked daily columns with one series hanging below zero on its own scale — triaged vs escalated, solved vs handed off.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Alerts", "Support", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "blast-radius",
    name: "Blast Radius",
    description:
      "What a key, agent or tool can reach, hop by hop around a centre, with the affected paths in red.",
    category: "generative",
    tags: ["scenario", "chart", "data"],
    variants: ["Leaked key", "Tool permissions", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "iso-bars",
    name: "Iso Bars",
    description:
      "Isometric stacked bars in two rows — the main volume behind, rework or failures in front.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Tokens", "Pipeline", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "hex-density",
    name: "Hex Density",
    description:
      "A density map of two measures in hexagons, split by a threshold line — retrieved vs dropped, fast vs slow.",
    category: "generative",
    tags: ["reusable", "chart"],
    variants: ["Retrieval", "Latency", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "data-table",
    name: "Data Table",
    description:
      "Tabular results — sortable columns, filter, pagination, row selection and copy as CSV.",
    category: "generative",
    tags: ["reusable", "data", "input"],
    variants: ["Table", "Selectable", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "stat-grid",
    name: "Stat Grid",
    description:
      "KPI cards with morphing numbers, deltas and sparklines for a quick summary answer.",
    category: "generative",
    tags: ["reusable", "data", "chart"],
    variants: ["KPIs", "Sparklines", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "form-card",
    name: "Form Card",
    description:
      "A form the agent asks the user to fill — fields, selects, validation and a submitted state.",
    category: "generative",
    tags: ["reusable", "input"],
    variants: ["Form", "Validation", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "result-carousel",
    name: "Result Carousel",
    description:
      "A row of result cards — image, title, meta and an action — with snap scrolling and arrows.",
    category: "generative",
    tags: ["reusable", "data", "layout"],
    variants: ["Cards", "Compact", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "slot-picker",
    name: "Slot Picker",
    description:
      "Pick a time the agent proposed — days, free slots, time zone and a confirm step.",
    category: "generative",
    tags: ["reusable", "input", "data"],
    variants: ["Week", "Day", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "confirmation-card",
    name: "Confirmation Card",
    description:
      "A summary of what the agent is about to do — line items, totals and confirm or edit before it acts.",
    category: "generative",
    tags: ["reusable", "input", "data"],
    variants: ["Summary", "Done", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "json-viewer",
    name: "JSON Viewer",
    description:
      "Structured output as a collapsible tree — types, counts, search, copy path and copy value.",
    category: "generative",
    tags: ["reusable", "data"],
    variants: ["Tree", "Raw", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "artifact-panel",
    name: "Artifact Panel",
    description:
      "A side canvas for what the agent made — live preview and source tabs, version history and download.",
    category: "generative",
    tags: ["ai", "data", "layout"],
    variants: ["Preview", "Versions", "Skeleton"],
    status: "ready",
    rtl: true,
  },
  {
    slug: "link-pills",
    name: "Link Pills",
    description: "Anchor filter pills with counts and a sliding highlight.",
    category: "foundations",
    tags: ["reusable", "input", "layout"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-29",
  },
  {
    slug: "breadcrumb",
    name: "Breadcrumb",
    description: "A compact accessible trail back up the page hierarchy.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-29",
  },
  {
    slug: "table-of-contents",
    name: "Table of Contents",
    description: "Scroll-spy section links for long documentation pages.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-29",
  },
  {
    slug: "link",
    name: "Link",
    description: "Text, button, icon, card and previous-next link compositions.",
    category: "foundations",
    tags: ["reusable", "input", "layout"],
    variants: ["Default", "Pager"],
    status: "ready",
    added: "2026-11-29",
  },
  {
    slug: "command-palette",
    name: "Command Palette",
    description: "A grouped command search dialog and its keyboard-shortcut trigger.",
    category: "foundations",
    tags: ["reusable", "input", "overlay"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-29",
  },
  {
    slug: "sidebar-nav",
    name: "Sidebar Nav",
    description: "Collapsible grouped navigation with persistent state and active links.",
    category: "foundations",
    tags: ["reusable", "layout"],
    variants: ["Default"],
    status: "ready",
    added: "2026-11-29",
  },
];

/** The catalog with dated entries first, newest first; the rest keep their order. */
export function newestFirst() {
  return catalog.toSorted((a, b) => (b.added ?? "").localeCompare(a.added ?? ""));
}

/** Released within the last two weeks of the build, so it gets a "New" tag. */
export function isNew(entry: CatalogEntry, now = Date.now()) {
  return !!entry.added && now - Date.parse(entry.added) < 14 * 24 * 60 * 60 * 1000;
}

export function getEntry(slug: string) {
  return catalog.find((entry) => entry.slug === slug);
}

export function getCategory(id: CategoryId) {
  const category = categories.find((candidate) => candidate.id === id);
  if (!category) {
    throw new Error(`Unknown category: ${id}`);
  }
  return category;
}

export function entriesByCategory(entries: ReadonlyArray<CatalogEntry> = catalog) {
  return categories.flatMap((category) => {
    const matches = entries.filter((entry) => entry.category === category.id);
    return matches.length > 0 ? [{ ...category, entries: matches }] : [];
  });
}

export function getTag(id: ComponentTagId) {
  const tag = componentTags.find((candidate) => candidate.id === id);
  if (!tag) {
    throw new Error(`Unknown component tag: ${id}`);
  }
  return tag;
}

export const reuseTags = componentTags.filter((tag) => tag.group === "reuse");
export const patternTags = componentTags.filter((tag) => tag.group === "pattern");

/** Flat order used for prev / next links — follows the sidebar. */
export function orderedEntries() {
  return entriesByCategory().flatMap((group) => group.entries);
}

export function getNeighbors(slug: string) {
  const list = orderedEntries();
  const index = list.findIndex((entry) => entry.slug === slug);
  return { prev: list[index - 1], next: list[index + 1] };
}

export const docsPages = [
  { href: "/components", name: "Introduction" },
  { href: "/docs/installation", name: "Installation" },
  { href: "/about", name: "About" },
] as const;
