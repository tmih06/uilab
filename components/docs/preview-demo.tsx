"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { Demo } from "./demo";
import type { DemoLocale } from "./demo";

type Props = {
  slug: string;
  variant: string;
  locale: DemoLocale;
  /** False when the component arrives by morph, which is its entrance. */
  entrance: boolean;
};

/** A live demo that can start at rest. Key it to remount the component. */
export function PreviewDemo({ entrance, ...props }: Props) {
  // `initial={false}` reaches every Motion element inside. Rendering once more
  // after mount lets elements added later animate in as usual.
  const [, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <AnimatePresence initial={entrance}>
      <Demo key="demo" {...props} />
    </AnimatePresence>
  );
}
