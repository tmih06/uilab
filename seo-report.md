# SEO audit — https://uilab.tmih06.com

_Generated 2026-11-28T09:07:54.816Z · provisional — 40/91 sitemap URLs sampled · seo-audit 2.2.1_

## SEO Score: 97/100 (provisional — 40/91 sitemap URLs sampled)

40 pages scored · 0 capped at 60 by a P1 · site-level penalty 1.

| Severity | Count | Meaning                                                     |
| -------- | ----: | ----------------------------------------------------------- |
| P1       |     0 | Crawl or index blocker — the page may not be indexed at all |
| P2       |     0 | Indexed but misrepresented                                  |
| P3       |    44 | Hygiene                                                     |

### Where the points went (`docs/11` rows)

| Category                        |  P1 |  P2 |  P3 | ≈ points lost |
| ------------------------------- | --: | --: | --: | ------------: |
| Indexability & crawl foundation |   0 |   0 |   1 |             1 |
| Rendering & mobile parity       |   0 |   0 |   0 |             0 |
| Structured data                 |   0 |   0 |  40 |             2 |
| Metadata quality                |   0 |   0 |   0 |             0 |
| Internationalization            |   0 |   0 |   0 |             0 |
| Headings, semantics & links     |   0 |   0 |   1 |           0.1 |
| Images                          |   0 |   0 |   0 |             0 |

Core Web Vitals are not in this number: they come from CrUX field data, not from fetching a page (`docs/05`).

## GEO Score: 60/100 (provisional — automated) · capped at 60 by a GEO blocker

| Category                                             | Points | / Max | Basis                                                                                                                            |
| ---------------------------------------------------- | -----: | ----: | -------------------------------------------------------------------------------------------------------------------------------- |
| AI crawler configuration                             |      0 |    20 | no explicit AI-crawler position in robots.txt                                                                                    |
| Extractable rendering                                |     20 |    20 | 40/40 pages carry their own subject in the raw HTML                                                                              |
| Extractable content structure _(heuristic)_          |     15 |    15 | 39/40 pages have ≥2 h2/h3 and a list or table (heuristic — whether sections lead with a direct answer needs a reader)            |
| Entity authority                                     |      4 |    20 | homepage: no Organization/Person entity, 0 sameAs link(s), WebSite node — About page and author bylines still need a human check |
| Classic-SEO prerequisite                             |     15 |    15 | round(SEO Score 97 × 0.15)                                                                                                       |
| No wasted/counterproductive GEO effort _(heuristic)_ |     10 |    10 | not measurable by fetching pages — awarded provisionally; verify no unsourced 'AI SEO' tactics were shipped                      |

Caveat: these are technical SEO/GEO readiness scores, not a ranking or traffic guarantee. Off-page factors — backlinks, content quality, competition — are out of scope and are not measured here.

## Crawler access (robots.txt, resolved per RFC 9309)

| Crawler              | Kind                | Used by                                                                                          | Homepage   | Rule group |
| -------------------- | ------------------- | ------------------------------------------------------------------------------------------------ | ---------- | ---------- |
| Googlebot            | Search engine       | Google (and Brave, which follows Googlebot rules)                                                | ✅ allowed | `*`        |
| Bingbot              | Search engine       | Bing, plus DuckDuckGo and Yahoo results (largely Bing-sourced) and Copilot answers built on Bing | ✅ allowed | `*`        |
| YandexBot            | Search engine       | Yandex                                                                                           | ✅ allowed | `*`        |
| Applebot             | Search engine       | Apple — Siri, Spotlight, Safari Suggestions                                                      | ✅ allowed | `*`        |
| DuckDuckBot          | Search engine       | DuckDuckGo's own crawler                                                                         | ✅ allowed | `*`        |
| Baiduspider          | Search engine       | Baidu                                                                                            | ✅ allowed | `*`        |
| Yeti                 | Search engine       | Naver                                                                                            | ✅ allowed | `*`        |
| SeznamBot            | Search engine       | Seznam                                                                                           | ✅ allowed | `*`        |
| OAI-SearchBot        | AI search / answers | ChatGPT search                                                                                   | ✅ allowed | `*`        |
| ChatGPT-User         | AI, user-triggered  | ChatGPT, fetching on a user's request                                                            | ✅ allowed | `*`        |
| GPTBot               | AI training         | OpenAI model training                                                                            | ✅ allowed | `*`        |
| Claude-SearchBot     | AI search / answers | Claude search                                                                                    | ✅ allowed | `*`        |
| Claude-User          | AI, user-triggered  | Claude, fetching on a user's request                                                             | ✅ allowed | `*`        |
| ClaudeBot            | AI training         | Anthropic model training                                                                         | ✅ allowed | `*`        |
| PerplexityBot        | AI search / answers | Perplexity search index                                                                          | ✅ allowed | `*`        |
| Perplexity-User      | AI, user-triggered  | Perplexity, fetching on a user's request                                                         | ✅ allowed | `*`        |
| Google-Extended      | AI training         | Gemini training & grounding (not Search)                                                         | ✅ allowed | `*`        |
| Applebot-Extended    | AI training         | Apple model training (not Siri/Spotlight)                                                        | ✅ allowed | `*`        |
| Meta-ExternalAgent   | AI training         | Meta model training                                                                              | ✅ allowed | `*`        |
| Meta-WebIndexer      | AI search / answers | Meta AI search results and citations                                                             | ✅ allowed | `*`        |
| Meta-ExternalFetcher | AI, user-triggered  | Meta AI, fetching on a user's request (may bypass robots.txt)                                    | ✅ allowed | `*`        |
| Amazonbot            | AI training         | Amazon products and services; may train Amazon AI models                                         | ✅ allowed | `*`        |
| Amzn-SearchBot       | AI search / answers | Alexa and Amazon search experiences (not AI training)                                            | ✅ allowed | `*`        |
| Amzn-User            | AI, user-triggered  | Alexa, fetching on a user's request                                                              | ✅ allowed | `*`        |
| CCBot                | AI training         | Common Crawl (feeds many models)                                                                 | ✅ allowed | `*`        |
| Bytespider           | AI training         | ByteDance model training                                                                         | ✅ allowed | `*`        |
| DuckAssistBot        | AI search / answers | DuckDuckGo AI answers                                                                            | ✅ allowed | `*`        |
| MistralAI-User       | AI, user-triggered  | Mistral Vibe, fetching on a user's request                                                       | ✅ allowed | `*`        |
| MistralAI-Index      | AI search / answers | Mistral search index (not AI training)                                                           | ✅ allowed | `*`        |
| MistralAI-Training   | AI training         | Mistral model training                                                                           | ✅ allowed | `*`        |

Allowing or blocking an AI crawler is a policy decision (`docs/10`), not a defect. Blocking a search engine is a defect unless someone decided it.

## Findings

### P1 — blockers

None.

### P2 — misrepresentation

None.

### P3 — hygiene (44)

- **robots.txt takes no explicit position on AI crawlers. Training, AI-search and user-triggered fetching are three different decisions; defaulting silently is not one of them.**
  - `/robots.txt`
  - Rule: `docs/10` · GEO (AI search readiness)
- **`<priority>` / `<changefreq>` are ignored by Google. They only make the file bigger.**
  - `https://uilab.tmih06.com/sitemap.xml`
  - Rule: `docs/06` · Indexability & crawl foundation
- **A JSON-LD node has no `@type`.**
  - `/`, `/components/action-button`, `/components/progress-bar`, `/components/text-field`, `/components/status-pill`, `/components/action-menu` _+33 more_
  - Rule: `docs/08` · Structured data
- **No JSON-LD. Structured data does not raise rankings, but it is how the entities on the page are stated unambiguously.**
  - `/docs/installation`
  - Rule: `docs/08` · Structured data
- **2 `<h1>` elements. One page, one main heading.**
  - `/components/support-widget`
  - Rule: `docs/04` · Headings, semantics & links
- **The homepage declares no `Organization` or `Person` entity in JSON-LD. Answer engines resolve _who_ is speaking from it, and `sameAs` on it is the highest-leverage GEO addition.**
  - `/`
  - Rule: `docs/10` · GEO (AI search readiness)

## Pages fetched

- `/` — 200 — uilab — free React components for AI chat and agent UIs
- `/docs/installation` — 200 — Installation — uilab
- `/components/action-button` — 200 — Action Button — React component for AI agents — uilab
- `/components/status-pill` — 200 — Status Pill — React component for AI agents — uilab
- `/components/progress-bar` — 200 — Progress Bar — React component for AI agents — uilab
- `/components/text-field` — 200 — Text Field — React component for AI agents — uilab
- `/components/action-menu` — 200 — Action Menu — React component for AI agents — uilab
- `/components/modal-sheet` — 200 — Modal Sheet — React component for AI agents — uilab
- `/components/select-field` — 200 — Select Field — React component for AI agents — uilab
- `/components/disclosure` — 200 — Disclosure — React component for AI agents — uilab
- `/components/loading-skeleton` — 200 — Loading Skeleton — React component for AI agents — uilab
- `/components/key-hint` — 200 — Key Hint — React component for AI agents — uilab
- `/components/empty-state` — 200 — Empty State — React component for AI agents — uilab
- `/components/drop-zone` — 200 — Drop Zone — React component for AI agents — uilab
- `/components/coding-agent` — 200 — Coding Agent — AI interface screen for React — uilab
- `/components/booking-assistant` — 200 — Booking Assistant — AI interface screen for React — uilab
- `/components/support-widget` — 200 — Support Widget — AI interface screen for React — uilab
- `/components/model-picker` — 200 — Model Picker — React component for AI agents — uilab
- `/components/streaming-message` — 200 — Streaming Message — React component for AI agents — uilab
- `/components/message-branches` — 200 — Message Branches — React component for AI agents — uilab
- `/components/agent-composer` — 200 — Agent Composer — React component for AI agents — uilab
- `/components/tool-approval-queue` — 200 — Tool Approval Queue — React component for AI agents — uilab
- `/components/file-changes` — 200 — File Changes — React component for AI agents — uilab
- `/components/mcp-servers` — 200 — MCP Servers — React component for AI agents — uilab
- `/components/checkpoint-timeline` — 200 — Checkpoint Timeline — React component for AI agents — uilab
- `/components/eval-results` — 200 — Eval Results — React component for AI agents — uilab
- `/components/eval-race` — 200 — Eval Race — React component for AI agents — uilab
- `/components/deploy-timeline` — 200 — Deploy Timeline — React component for AI agents — uilab
- `/components/inbox-cleanup` — 200 — Inbox Cleanup — React component for AI agents — uilab
- `/components/renewal-rings` — 200 — Renewal Rings — React component for AI agents — uilab
- `/components/message-log` — 200 — Message Log — React component for AI agents — uilab
- `/components/memory-panel` — 200 — Memory Panel — React component for AI agents — uilab
- `/components/rate-limits` — 200 — Rate Limits — React component for AI agents — uilab
- `/components/user-message` — 200 — User Message — React component for AI agents — uilab
- `/components/prompt-suggestions` — 200 — Prompt Suggestions — React component for AI agents — uilab
- `/components/code-block` — 200 — Code Block — React component for AI agents — uilab
- `/components/chart-card` — 200 — Chart Card — React component for AI agents — uilab
- `/components/tick-gauge` — 200 — Tick Gauge — React component for AI agents — uilab
- `/components/radial-dots` — 200 — Radial Dots — React component for AI agents — uilab
- `/components/radar-chart` — 200 — Radar Chart — React component for AI agents — uilab
