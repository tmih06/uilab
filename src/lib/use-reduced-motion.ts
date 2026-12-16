import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** The live system reduced-motion preference; Motion's hook only keeps its first value. */
export function useReducedMotionPreference() {
  const [reduced, setReduced] = useState(
    () => typeof window === "undefined" || window.matchMedia(QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}
