# Component detail preview

## Sub-features

- Component detail pages render description, metadata, preview/code tabs, installation, usage and props.
- Preview variant radios switch demos without a page reload.
- Preview controls cover locale/direction, theme, reduced motion and width where available.
- Copyable install commands are shown for each package manager.

## How to get to it (user POV)

From a catalog card or directly at `/components/<slug>`, a user opens a component page, switches variants (for example `Playground`/`Group` or `Single`/`Group`), toggles preview controls, and copies or reads the install command.

## Driving it with Playwright

1. Go to `/components/<slug>` and wait for hydration, `main`, and `[data-testid="component-demo"]`.
2. Capture the default demo.
3. Click a variant by role radio, for example `page.getByRole("radio", { name: "Group" })`; because hydration can replace the first server-rendered control, retry the click until it is checked.
4. Prove the demo content changed and capture both states.
5. Operate one preview chrome control relevant to the change: theme, reduced mode, width, or language. Prove the stage attribute, class, pressed/checked state, or visible text changes.
6. Switch to the install/code tabs when testing documentation and capture the visible command or code.

## Gotchas

- The first click on a variant can land before hydration; the existing e2e pattern retries until the radio remains checked.
- Preview internals may scale or crop tall demos by design. Verify the demo's own responsive behavior inside `[data-testid="component-demo"]` rather than judging only the outer frame.
- Demos do not receive `locale`/`labels` directly; translation comes from the preview provider.
