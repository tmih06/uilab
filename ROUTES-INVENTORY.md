# Routes Inventory

Baseline commit: `a9678c6d1bae07de46bcf5a82227f5b8899de0b5`  
Post-fix audit build: 100 generated HTML documents (92 indexable, 7 noindex screen previews, 1 noindex 404).

Rendering is static prerendering/SSG for every HTML route: React is rendered server-side at build time into `dist`, then hydrated. Machine endpoints are static JSON/text artifacts.

| Route                | Current → correct bucket            | Rendering       | Notes                                                                                 |
| -------------------- | ----------------------------------- | --------------- | ------------------------------------------------------------------------------------- |
| `/`                  | `public-index` → `public-index`     | SSG + hydration | Home/catalog landing; canonical host/root; in sitemap.                                |
| `/components`        | `public-index` → `public-index`     | SSG + hydration | Visible catalog of all 88 components; in sitemap.                                     |
| `/docs/installation` | `public-index` → `public-index`     | SSG + hydration | Installation documentation; in sitemap.                                               |
| `/about`             | absent → `public-index`             | SSG + hydration | Added maintainer/entity page; in sitemap.                                             |
| `/404`               | `public-noindex` → `public-noindex` | SSG             | Error document; `noindex,follow`; absent from sitemap; missing paths return real 404. |

## Component documentation routes

| Route                              | Current → correct bucket        | Rendering       | Notes                                                        |
| ---------------------------------- | ------------------------------- | --------------- | ------------------------------------------------------------ |
| `/components/surface`              | `public-index` → `public-index` | SSG + hydration | Surface; foundations documentation; in sitemap.              |
| `/components/action-button`        | `public-index` → `public-index` | SSG + hydration | Action Button; foundations documentation; in sitemap.        |
| `/components/choice-controls`      | `public-index` → `public-index` | SSG + hydration | Choice Controls; foundations documentation; in sitemap.      |
| `/components/status-pill`          | `public-index` → `public-index` | SSG + hydration | Status Pill; foundations documentation; in sitemap.          |
| `/components/segmented-control`    | `public-index` → `public-index` | SSG + hydration | Segmented Control; foundations documentation; in sitemap.    |
| `/components/progress-bar`         | `public-index` → `public-index` | SSG + hydration | Progress Bar; foundations documentation; in sitemap.         |
| `/components/rolling-number`       | `public-index` → `public-index` | SSG + hydration | Rolling Number; foundations documentation; in sitemap.       |
| `/components/text-field`           | `public-index` → `public-index` | SSG + hydration | Text Field; foundations documentation; in sitemap.           |
| `/components/tooltip-hint`         | `public-index` → `public-index` | SSG + hydration | Tooltip; foundations documentation; in sitemap.              |
| `/components/action-menu`          | `public-index` → `public-index` | SSG + hydration | Action Menu; foundations documentation; in sitemap.          |
| `/components/popover-panel`        | `public-index` → `public-index` | SSG + hydration | Popover Panel; foundations documentation; in sitemap.        |
| `/components/modal-sheet`          | `public-index` → `public-index` | SSG + hydration | Modal Sheet; foundations documentation; in sitemap.          |
| `/components/toast-stack`          | `public-index` → `public-index` | SSG + hydration | Toast Stack; foundations documentation; in sitemap.          |
| `/components/select-field`         | `public-index` → `public-index` | SSG + hydration | Select Field; foundations documentation; in sitemap.         |
| `/components/tab-panels`           | `public-index` → `public-index` | SSG + hydration | Tab Panels; foundations documentation; in sitemap.           |
| `/components/disclosure`           | `public-index` → `public-index` | SSG + hydration | Disclosure; foundations documentation; in sitemap.           |
| `/components/agent-avatar`         | `public-index` → `public-index` | SSG + hydration | Agent Avatar; foundations documentation; in sitemap.         |
| `/components/loading-skeleton`     | `public-index` → `public-index` | SSG + hydration | Loading Skeleton; foundations documentation; in sitemap.     |
| `/components/range-slider`         | `public-index` → `public-index` | SSG + hydration | Range Slider; foundations documentation; in sitemap.         |
| `/components/key-hint`             | `public-index` → `public-index` | SSG + hydration | Key Hint; foundations documentation; in sitemap.             |
| `/components/loader`               | `public-index` → `public-index` | SSG + hydration | Loader; foundations documentation; in sitemap.               |
| `/components/empty-state`          | `public-index` → `public-index` | SSG + hydration | Empty State; foundations documentation; in sitemap.          |
| `/components/date-field`           | `public-index` → `public-index` | SSG + hydration | Date Field; foundations documentation; in sitemap.           |
| `/components/drop-zone`            | `public-index` → `public-index` | SSG + hydration | Drop Zone; foundations documentation; in sitemap.            |
| `/components/ai-chat`              | `public-index` → `public-index` | SSG + hydration | AI Chat; screens documentation; in sitemap.                  |
| `/components/coding-agent`         | `public-index` → `public-index` | SSG + hydration | Coding Agent; screens documentation; in sitemap.             |
| `/components/data-answer`          | `public-index` → `public-index` | SSG + hydration | Data Answer; screens documentation; in sitemap.              |
| `/components/booking-assistant`    | `public-index` → `public-index` | SSG + hydration | Booking Assistant; screens documentation; in sitemap.        |
| `/components/agent-console`        | `public-index` → `public-index` | SSG + hydration | Agent Console; screens documentation; in sitemap.            |
| `/components/support-widget`       | `public-index` → `public-index` | SSG + hydration | Support Widget; screens documentation; in sitemap.           |
| `/components/handoff-inbox`        | `public-index` → `public-index` | SSG + hydration | Handoff Inbox; screens documentation; in sitemap.            |
| `/components/model-picker`         | `public-index` → `public-index` | SSG + hydration | Model Picker; conversation documentation; in sitemap.        |
| `/components/voice-session`        | `public-index` → `public-index` | SSG + hydration | Voice Session; conversation documentation; in sitemap.       |
| `/components/streaming-message`    | `public-index` → `public-index` | SSG + hydration | Streaming Message; conversation documentation; in sitemap.   |
| `/components/agent-status`         | `public-index` → `public-index` | SSG + hydration | Agent Status; conversation documentation; in sitemap.        |
| `/components/message-branches`     | `public-index` → `public-index` | SSG + hydration | Message Branches; conversation documentation; in sitemap.    |
| `/components/response-feedback`    | `public-index` → `public-index` | SSG + hydration | Response Feedback; conversation documentation; in sitemap.   |
| `/components/agent-composer`       | `public-index` → `public-index` | SSG + hydration | Agent Composer; conversation documentation; in sitemap.      |
| `/components/agent-question`       | `public-index` → `public-index` | SSG + hydration | Agent Question; conversation documentation; in sitemap.      |
| `/components/tool-approval-queue`  | `public-index` → `public-index` | SSG + hydration | Tool Approval Queue; tools documentation; in sitemap.        |
| `/components/tool-call-block`      | `public-index` → `public-index` | SSG + hydration | Tool Call Block; tools documentation; in sitemap.            |
| `/components/file-changes`         | `public-index` → `public-index` | SSG + hydration | File Changes; tools documentation; in sitemap.               |
| `/components/terminal-output`      | `public-index` → `public-index` | SSG + hydration | Terminal Output; tools documentation; in sitemap.            |
| `/components/mcp-servers`          | `public-index` → `public-index` | SSG + hydration | MCP Servers; tools documentation; in sitemap.                |
| `/components/background-agents`    | `public-index` → `public-index` | SSG + hydration | Background Agents Panel; planning documentation; in sitemap. |
| `/components/checkpoint-timeline`  | `public-index` → `public-index` | SSG + hydration | Checkpoint Timeline; planning documentation; in sitemap.     |
| `/components/run-trace`            | `public-index` → `public-index` | SSG + hydration | Run Trace; observability documentation; in sitemap.          |
| `/components/eval-results`         | `public-index` → `public-index` | SSG + hydration | Eval Results; observability documentation; in sitemap.       |
| `/components/lap-timer`            | `public-index` → `public-index` | SSG + hydration | Lap Timer; observability documentation; in sitemap.          |
| `/components/eval-race`            | `public-index` → `public-index` | SSG + hydration | Eval Race; observability documentation; in sitemap.          |
| `/components/tool-call-graph`      | `public-index` → `public-index` | SSG + hydration | Tool Call Graph; observability documentation; in sitemap.    |
| `/components/deploy-timeline`      | `public-index` → `public-index` | SSG + hydration | Deploy Timeline; observability documentation; in sitemap.    |
| `/components/tone-rewrite`         | `public-index` → `public-index` | SSG + hydration | Tone Rewrite; generative documentation; in sitemap.          |
| `/components/inbox-cleanup`        | `public-index` → `public-index` | SSG + hydration | Inbox Cleanup; generative documentation; in sitemap.         |
| `/components/clause-playbook`      | `public-index` → `public-index` | SSG + hydration | Clause Playbook; generative documentation; in sitemap.       |
| `/components/renewal-rings`        | `public-index` → `public-index` | SSG + hydration | Renewal Rings; generative documentation; in sitemap.         |
| `/components/delivery-heatmap`     | `public-index` → `public-index` | SSG + hydration | Delivery Heatmap; observability documentation; in sitemap.   |
| `/components/message-log`          | `public-index` → `public-index` | SSG + hydration | Message Log; observability documentation; in sitemap.        |
| `/components/context-window-meter` | `public-index` → `public-index` | SSG + hydration | Context Window Meter; usage documentation; in sitemap.       |
| `/components/memory-panel`         | `public-index` → `public-index` | SSG + hydration | Memory Panel; usage documentation; in sitemap.               |
| `/components/usage-summary`        | `public-index` → `public-index` | SSG + hydration | Usage Summary; usage documentation; in sitemap.              |
| `/components/rate-limits`          | `public-index` → `public-index` | SSG + hydration | Rate Limits; usage documentation; in sitemap.                |
| `/components/chat-thread`          | `public-index` → `public-index` | SSG + hydration | Chat Thread; conversation documentation; in sitemap.         |
| `/components/user-message`         | `public-index` → `public-index` | SSG + hydration | User Message; conversation documentation; in sitemap.        |
| `/components/conversation-list`    | `public-index` → `public-index` | SSG + hydration | Conversation List; conversation documentation; in sitemap.   |
| `/components/prompt-suggestions`   | `public-index` → `public-index` | SSG + hydration | Prompt Suggestions; conversation documentation; in sitemap.  |
| `/components/attachment-preview`   | `public-index` → `public-index` | SSG + hydration | Attachment Preview; conversation documentation; in sitemap.  |
| `/components/code-block`           | `public-index` → `public-index` | SSG + hydration | Code Block; conversation documentation; in sitemap.          |
| `/components/source-list`          | `public-index` → `public-index` | SSG + hydration | Source List; conversation documentation; in sitemap.         |
| `/components/chart-card`           | `public-index` → `public-index` | SSG + hydration | Chart Card; generative documentation; in sitemap.            |
| `/components/dot-histogram`        | `public-index` → `public-index` | SSG + hydration | Dot Histogram; generative documentation; in sitemap.         |
| `/components/tick-gauge`           | `public-index` → `public-index` | SSG + hydration | Tick Gauge; generative documentation; in sitemap.            |
| `/components/mirror-strips`        | `public-index` → `public-index` | SSG + hydration | Mirror Strips; generative documentation; in sitemap.         |
| `/components/radial-dots`          | `public-index` → `public-index` | SSG + hydration | Radial Dots; generative documentation; in sitemap.           |
| `/components/match-field`          | `public-index` → `public-index` | SSG + hydration | Match Field; generative documentation; in sitemap.           |
| `/components/radar-chart`          | `public-index` → `public-index` | SSG + hydration | Radar Chart; generative documentation; in sitemap.           |
| `/components/diverging-bars`       | `public-index` → `public-index` | SSG + hydration | Diverging Bars; generative documentation; in sitemap.        |
| `/components/blast-radius`         | `public-index` → `public-index` | SSG + hydration | Blast Radius; generative documentation; in sitemap.          |
| `/components/iso-bars`             | `public-index` → `public-index` | SSG + hydration | Iso Bars; generative documentation; in sitemap.              |
| `/components/hex-density`          | `public-index` → `public-index` | SSG + hydration | Hex Density; generative documentation; in sitemap.           |
| `/components/data-table`           | `public-index` → `public-index` | SSG + hydration | Data Table; generative documentation; in sitemap.            |
| `/components/stat-grid`            | `public-index` → `public-index` | SSG + hydration | Stat Grid; generative documentation; in sitemap.             |
| `/components/form-card`            | `public-index` → `public-index` | SSG + hydration | Form Card; generative documentation; in sitemap.             |
| `/components/result-carousel`      | `public-index` → `public-index` | SSG + hydration | Result Carousel; generative documentation; in sitemap.       |
| `/components/slot-picker`          | `public-index` → `public-index` | SSG + hydration | Slot Picker; generative documentation; in sitemap.           |
| `/components/confirmation-card`    | `public-index` → `public-index` | SSG + hydration | Confirmation Card; generative documentation; in sitemap.     |
| `/components/json-viewer`          | `public-index` → `public-index` | SSG + hydration | JSON Viewer; generative documentation; in sitemap.           |
| `/components/artifact-panel`       | `public-index` → `public-index` | SSG + hydration | Artifact Panel; generative documentation; in sitemap.        |

## Full-screen preview routes

| Route                        | Current → correct bucket            | Rendering       | Notes                                                                                                                |
| ---------------------------- | ----------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/screens/ai-chat`           | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/ai-chat`; absent from sitemap.           |
| `/screens/coding-agent`      | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/coding-agent`; absent from sitemap.      |
| `/screens/data-answer`       | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/data-answer`; absent from sitemap.       |
| `/screens/booking-assistant` | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/booking-assistant`; absent from sitemap. |
| `/screens/agent-console`     | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/agent-console`; absent from sitemap.     |
| `/screens/support-widget`    | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/support-widget`; absent from sitemap.    |
| `/screens/handoff-inbox`     | `public-noindex` → `public-noindex` | SSG + hydration | Deliberate preview surface; `noindex,follow`; canonicalizes to `/components/handoff-inbox`; absent from sitemap.     |

## Machine and operational surfaces

| Route/pattern                       | Current → correct bucket                                      | Rendering     | Notes                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `/source/:slug` (88 concrete files) | `private` machine/API surface → `private` machine/API surface | Static JSON   | Publicly readable by design for the copy-source UX, but not an indexable page; robots.txt disallows crawling. Missing slugs return 404. |
| `/r/*.json` (92 concrete files)     | `private` machine/API surface → `private` machine/API surface | Static JSON   | Public shadcn registry artifacts; intentionally no auth; robots.txt disallows crawling. Missing artifacts return 404.                   |
| `/llms.txt`                         | `public-noindex` → `public-noindex`                           | Static text   | LLM-oriented index retained as a service artifact; now carries `X-Robots-Tag: noindex`; absent from sitemap.                            |
| `/llms-full.txt`                    | `public-noindex` → `public-noindex`                           | Static text   | Same treatment as `/llms.txt`.                                                                                                          |
| `/robots.txt`                       | operational, not a content page                               | Static text   | Explicit AI allow policy plus `/source/` and `/r/` disallow; references sitemap.                                                        |
| `/sitemap.xml`                      | operational, not a content page                               | Static XML    | Exactly the 92 `public-index` URLs; every URL has content-derived `lastmod`.                                                            |
| `/assets/*`, icons, OG images       | static resources, not content pages                           | Static assets | Hash-immutable assets; OG image existence verified in generated output.                                                                 |

## Mismatches to fix

No current route classification mismatches remain. The audit-time fixes were quality/consolidation changes rather than bucket changes: `/about` was added for entity clarity; screen previews remain deliberately `noindex` and canonicalized; machine endpoints remain deliberately outside the sitemap and robots-disallowed.
