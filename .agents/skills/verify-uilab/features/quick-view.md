# Quick view

## Sub-features

- Clicking a catalog card opens a large quick-view dialog without changing the home URL.
- Variant and width controls can be tweaked inside the dialog.
- Popups inside a demo do not close the quick view.
- Escape and the close button restore focus to the originating card.
- `Open full page` navigates to `/components/<slug>`.

## How to get to it (user POV)

On the catalog, a user clicks a component card, inspects the live preview, changes a variant or phone/desktop width, presses Escape or clicks close, and returns to the same card.

## Driving it with Playwright

1. Go to `/` and click `#content ul.grid > li > a[href="/components/action-menu"]`.
2. Assert the first role `dialog` is visible and the URL is still `/`.
3. Click a variant radio in the dialog and assert it becomes checked.
4. Capture the dialog before and after the variant change.
5. Press Escape; assert no dialog remains and the originating card is visible and focused.
6. Reopen, click `Close preview`, and repeat the focus assertion.
7. For navigation coverage, reopen and click `Open full page`; assert the URL ends with the component slug.

## Gotchas

- Quick view morphs from the card; reduced-motion users get a simpler transition. Do not assert exact animation timing.
- Tall demos are intended to fit without scrolling in quick view at both desktop and phone sizes; use the existing geometry assertions in `e2e/quick-view.spec.ts` as the reference.
- Popups render in the browser top layer, so a menu may appear outside the dialog in the accessibility tree while the dialog remains open.
