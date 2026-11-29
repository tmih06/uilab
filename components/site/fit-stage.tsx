import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shows its content whole inside the space it is given: at full size when there
 * is room, scaled down when there is not, never scrolled.
 */
export function FitStage({
  className,
  frameClassName,
  children,
}: {
  className?: string;
  frameClassName?: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = frame.current;
    const inner = content.current;
    if (!outer || !inner) {
      return;
    }
    const fit = () => {
      // Layout sizes, which the transform below does not change.
      const width = Math.max(inner.offsetWidth, inner.scrollWidth);
      const scale = Math.min(
        1,
        outer.clientWidth / width,
        outer.clientHeight / inner.offsetHeight,
      );
      // No transform at full size: it would capture fixed-position children.
      inner.style.transform = scale < 1 ? `scale(${scale})` : "";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    // `clip` rather than `hidden`: focusing something inside cannot scroll it.
    <div
      ref={frame}
      data-flight="frame"
      className={cn(
        "absolute inset-x-0 top-12 bottom-3 flex items-center justify-center overflow-clip",
        frameClassName,
      )}
    >
      <div ref={content} className={cn("w-full shrink-0 px-4", className)}>
        {children}
      </div>
    </div>
  );
}
