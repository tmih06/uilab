# Component catalog

## Sub-features

- Browse all component cards at `/` or `/components`.
- Filter by reuse pills (`All`, `Reusable`, `AI product`, `Scenario-specific`) and category pills.
- Filter state persists in the URL and survives reload/back navigation.
- Cards link to component detail pages and open quick view when appropriate.

## How to get to it (user POV)

Open the uilab home page. The catalog is the main grid below the filter pills. A user clicks a reuse or category pill, watches the cards and `Showing N of M components` count change, then reloads or navigates back.

## Driving it with Playwright

1. Go to `/` and wait for `html[data-uilab-hydrated="true"]` plus `#content`.
2. Capture the initial grid and the text matching `Showing \d+ of \d+ components`.
3. Click `page.getByRole("navigation", { name: "Reuse" }).getByRole("link", { name: /^Scenario-specific/ })`.
4. Prove the URL matches `?reuse=scenario`, the count changed, a scenario card such as `Inbox Cleanup` is visible, and an unrelated card such as `Action Button` is absent.
5. Click the first category link inside `page.getByRole("navigation", { name: "Category" })`; capture the combined URL and grid.
6. Reload and prove the count/cards persist; use browser Back and prove the prior filter returns.

## Gotchas

- The grid animates when motion is enabled. Use `expect.poll` or wait for the count/card assertions rather than fixed sleeps.
- `GitHub` metadata can make a network call; mock `https://api.github.com/**` only when that boundary matters.
- Card thumbnails are generated images in production but live demos may hydrate asynchronously in dev; wait for the card link itself, not the artwork.
