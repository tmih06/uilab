import { flushSync } from "react-dom";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";

/**
 * Applies `update` cleanly and plays a short GPU-only cross-fade/settle on the
 * stage container (zero DOM cloning or layout-box morphing, so zoomed canvas
 * demos never collapse or clip on example/language changes). `instant` is for
 * keyboard changes.
 */
export function morphPreview(
  stage: HTMLElement | null,
  update: () => void,
  instant: boolean,
) {
  if (!stage || instant) {
    update();
    return;
  }

  for (const animation of stage.getAnimations()) {
    animation.cancel();
  }

  flushSync(update);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    stage.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 120,
      easing: CSS_EASE_OUT,
    });
    return;
  }

  stage.animate(
    [
      { opacity: 0, transform: "scale(0.985)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    {
      duration: 160,
      easing: CSS_EASE_OUT,
    },
  );
}
