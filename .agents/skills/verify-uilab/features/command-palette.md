# Command palette

## Sub-features

- `Ctrl+K` opens the command palette.
- Search filters components by names, descriptions and tags.
- Keyboard highlight and Enter navigate to the selected result.
- Escape closes the palette and preserves empty-state behavior.

## How to get to it (user POV)

A user presses `Ctrl+K`, types a component name or tag, moves through results with the keyboard, presses Enter to open one, or presses Escape to dismiss the palette.

## Driving it with Playwright

1. Go to `/` and press `Control+K` until role `dialog` appears; the open helper in e2e retries because the global shortcut is installed during hydration.
2. Fill the role `combobox` named like `search components and docs` with `scenario-specific`.
3. Prove an option such as `Inbox Cleanup` is visible while an unrelated option such as `Action Button` is absent.
4. Capture the open filtered palette.
5. Use arrow keys and Enter on a result; prove navigation to the expected component or docs route.
6. Reopen and press Escape; prove the dialog closes and focus returns to the page.

## Gotchas

- The palette input role is `combobox`, not `textbox`.
- Search data includes tags that are not necessarily visible on cards.
- If testing before hydration, the first `Ctrl+K` can be swallowed; retry briefly rather than treating one missed keypress as failure.
