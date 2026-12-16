import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { contentSize, fitStageScale } from "./thumbnail-fit";

/**
 * Shows its content whole inside the space it is given: scaled up when small
 * so it fills the preview cleanly, scaled down when too large, never scrolled.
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
      if (!outer.clientWidth || !outer.clientHeight) {
        return;
      }
      // An in-tree fixed overlay (e.g. an image lightbox) needs an untransformed
      // ancestor so `position: fixed` still sizes against the viewport.
      if (inner.querySelector('[role="dialog"]')) {
        inner.style.transform = "";
        return;
      }
      const padX = 16;
      const availW = Math.max(1, outer.clientWidth - padX * 2);
      const availH = Math.max(1, outer.clientHeight);
      const { x, y, width, height } = contentSize(inner);
      const scale = fitStageScale(width, height, availW, availH);
      const cx = x + width / 2;
      const cy = y + height / 2;
      const dx = inner.offsetWidth / 2 - cx;
      const dy = inner.offsetHeight / 2 - cy;
      const ox = (outer.clientWidth - inner.offsetWidth) / 2;
      const oy = (outer.clientHeight - inner.offsetHeight) / 2;
      const clipsAtOne =
        ox + x < padX - 1 ||
        ox + x + width > outer.clientWidth - padX + 1 ||
        oy + y < -1 ||
        oy + y + height > outer.clientHeight + 1;
      // Leave transform off at 1:1 when already unclipped and centered.
      if (
        Math.abs(scale - 1) < 0.01 &&
        !clipsAtOne &&
        Math.abs(dx) < 2 &&
        Math.abs(dy) < 2
      ) {
        inner.style.transform = "";
      } else {
        inner.style.transform = `translate(${dx * scale}px, ${dy * scale}px) scale(${scale})`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    observer.observe(inner);
    let pending = 0;
    const schedule = () => {
      pending ||= requestAnimationFrame(() => {
        pending = 0;
        fit();
      });
    };
    const changes = new MutationObserver(schedule);
    changes.observe(inner, { childList: true, subtree: true });
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        schedule();
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(pending);
      observer.disconnect();
      changes.disconnect();
    };
  }, []);

  return (
    // `clip` rather than `hidden`: focusing something inside cannot scroll it.
    <div
      ref={frame}
      data-flight="frame"
      className={cn(
        "absolute inset-x-0 top-14 bottom-11 flex items-center justify-center overflow-clip",
        frameClassName,
      )}
    >
      <div ref={content} className={cn("w-full shrink-0 px-4", className)}>
        {children}
      </div>
    </div>
  );
}
