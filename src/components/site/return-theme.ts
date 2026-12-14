// Registered as colours in globals.css, which is what lets them interpolate.
const tokens = [
  "--background",
  "--foreground",
  "--surface",
  "--surface-inset",
  "--surface-raised",
  "--border",
  "--muted-foreground",
  "--ring",
  "--brand",
  "--brand-foreground",
  "--positive",
  "--negative",
  "--warning",
  "--button-foreground",
  "--button-edge",
];

const read = (element: Element) => {
  const style = getComputedStyle(element);
  return Object.fromEntries(tokens.map((name) => [name, style.getPropertyValue(name)]));
};

/**
 * Takes a re-themed element back to the page's theme as a blend over
 * `duration` milliseconds. `change` drops the element's own theme.
 */
export function blendToPageTheme(
  element: HTMLElement,
  change: () => void,
  duration: number,
) {
  // Lets what is coloured by theme class, not by token, transition too.
  element.dataset.leaving = "";
  element.animate([read(element), read(document.documentElement)], {
    duration,
    easing: "ease-in-out",
    // Holds the page's colours until the preview is gone.
    fill: "forwards",
  });
  change();
}
