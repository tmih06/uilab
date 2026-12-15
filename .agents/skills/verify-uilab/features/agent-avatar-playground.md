# Agent Avatar playground

## Sub-features

- The default `/components/agent-avatar` demo is a Winkfold playground, not a static initials gallery.
- The avatar combobox offers deterministic selection plus every pinned Winkfold character.
- Controls customize seed, pack, avatar, shape, season, motion, palette/custom colors, size, background/custom background, reaction, status badge, title, photo URL/alt and interactivity.
- The main SVG exposes `data-wf-id`, `data-wf-pack`, `data-wf-shape` and `data-wf-motion` as observable state.
- The `Group` variant stacks Winkfold avatars with overflow count and tooltips.

## How to get to it (user POV)

Open `/components/agent-avatar`. In the `Playground` variant, a user edits the seed or chooses a pack/avatar, changes visual controls, watches the large avatar and grouped examples update, switches to `Group`, and inspects the stacked people.

## Driving it with Playwright

1. Go to `/components/agent-avatar`, wait for hydration and `[data-testid="component-demo"]`, then capture the default playground.
2. Assert the first `svg[data-wf-id]` is visible.
3. Click the `Avatar` combobox, type `bright`, choose the option matching `Bright Eyed`, and assert the main SVG has `data-wf-id="blocks/bright-eyed"`; capture the result.
4. Change `Shape` to the exact option `Square` and `Motion` to the exact option `Off`; assert `data-wf-shape="square"` and `data-wf-motion="off"`.
5. Change `Status badge` to `Online`; assert the accessible label includes the seed and status.
6. Fill `Photo URL` with a small data URL and `Photo alt` with a meaningful value; assert `img[data-wf-image]` appears with that alt. Clear it and prove the SVG returns.
7. Toggle interactive on, focus the avatar, press Enter or Space, and capture the visible reaction/pop state.
8. Switch to the `Group` radio and prove multiple `svg[data-wf-id]` elements plus the `+N` overflow are visible.

## Gotchas

- The avatar list is intentionally large: deterministic/auto plus 118 pinned characters. Assert the option count when the regression is about completeness.
- `reaction` only visibly affects Profiles avatars; seasonal controls only affect seasonal editions. Pin a compatible character before judging those controls.
- Supplying a photo replaces the SVG until the photo is cleared or errors; that is intentional fallback behavior, not missing Winkfold art.
- Some avatar names contain control labels such as `Square`; use exact role-name matching for playground control options when the avatar combobox has been opened earlier in the same journey.
- Agentation connection-refused console noise can appear in isolated dev environments and is unrelated to this component.
