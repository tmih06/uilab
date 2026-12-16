// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
import { skeleton } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * Placeholder block. A slow opacity pulse — no shimmer sweep — and static
 * under reduced motion. Size it with className (h-*, w-*, rounded-*).
 */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden="true" className={cn(skeleton, className)} {...props} />;
}

/** Inline placeholder for titles and meta text inside headings and paragraphs. */
export function SkeletonLine({ className, ...props }: React.ComponentProps<"span">) {
  return <span aria-hidden="true" className={cn(skeleton, className)} {...props} />;
}

const skeletonizedContent = [
  "contents pointer-events-none select-none",
  "[&>*]:animate-pulse",
  "motion-reduce:[&>*]:animate-none",
  "[&>*]:grayscale",
  "[&>*]:text-transparent!",
  "[&_*]:text-transparent!",
  "[&_*]:caret-transparent!",
  "[&_input::placeholder]:text-transparent!",
  "[&_textarea::placeholder]:text-transparent!",
  "[&_*]:shadow-none!",
  "[&_*]:bg-none!",
  "[&_button]:bg-tint!",
  "[&_input]:bg-tint!",
  "[&_textarea]:bg-tint!",
  "[&_select]:bg-tint!",
  "[&_svg]:rounded-md!",
  "[&_svg]:bg-tint!",
  "[&_svg_*]:fill-transparent!",
  "[&_svg_*]:stroke-transparent!",
  "[&_:not(:has(*))]:rounded-sm!",
  "[&_:not(:has(*))]:bg-tint!",
].join(" ");

/**
 * Layout-preserving loading state for stale or representative data. The filled
 * markup stays in the box tree, so the skeleton has exactly its footprint;
 * skeleton tinting makes the content unreadable without moving anything. Both
 * wrappers are display contents (the status itself is visually hidden), so the
 * scaffold adds no box of its own and cannot change the component's size.
 */
export function SkeletonScaffold({
  label = "Loading",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <div role="status" aria-atomic="true" className="sr-only">
        {label}
      </div>
      <div
        aria-hidden="true"
        inert
        className={cn(skeletonizedContent, className)}
        {...props}
      >
        {children}
      </div>
    </>
  );
}

/** Wraps skeletons so assistive tech hears one "Loading" instead of empty blocks. */
export function SkeletonGroup({
  label = "Loading",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-atomic="true" className={className} {...props}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

const lineWidths = ["w-11/12", "w-4/5", "w-3/5"];

/** An assistant message loading: avatar and three lines of varied width. */
export function MessageSkeleton({
  lines = 3,
  label = "Loading message",
  className,
}: {
  lines?: number;
  /** Spoken label, for translating. */
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonGroup label={label} className={cn("flex gap-3", className)}>
      <Skeleton className="size-7 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-3 w-24" />
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton
            key={i}
            className={cn("h-3", lineWidths[i % lineWidths.length])}
            style={{ animationDelay: `${(i + 1) * 120}ms` }}
          />
        ))}
      </div>
    </SkeletonGroup>
  );
}

/** A card loading: media area, title and meta. */
export function CardSkeleton({
  media = true,
  label = "Loading card",
  className,
}: {
  media?: boolean;
  /** Spoken label, for translating. */
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonGroup
      label={label}
      className={cn("flex flex-col gap-2.5 rounded-2xl bg-surface-inset p-2", className)}
    >
      {media && <Skeleton className="aspect-[16/10] w-full rounded-xl" />}
      <div className="flex flex-col gap-2 px-1 pb-1">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-3 w-1/2" style={{ animationDelay: "120ms" }} />
      </div>
    </SkeletonGroup>
  );
}
