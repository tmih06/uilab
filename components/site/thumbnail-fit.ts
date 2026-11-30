/** The width a card lays its demo out at, as wide as the preview gives it. */
export const THUMBNAIL_STAGE = 800;

/** The space the demo really takes on the stage, which is often much narrower. */
export function contentSize(stage: HTMLElement) {
  let width = 0;
  const visit = (element: Element) => {
    // The prerendered picture sits in a wrapper without a box of its own.
    if (element.classList.contains("contents")) {
      Array.from(element.children).forEach(visit);
    } else if ("offsetWidth" in element && typeof element.offsetWidth === "number") {
      width = Math.max(width, element.offsetWidth);
    }
  };
  Array.from(stage.children).forEach(visit);
  return {
    width: width || THUMBNAIL_STAGE,
    height: Math.max(stage.offsetHeight, 1),
  };
}
