// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { ArrowClockwise, ArrowUpRight } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Button, IconButton, Pressable } from "@/components/ui/action-button";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { IconTile } from "@/components/ui/surface";
import { EASE_OUT, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type PromptSuggestion = {
  id: string;
  title: string;
  /** Second line on cards; ignored by chips. */
  hint?: string;
  icon?: Icon;
  /** Text to send; defaults to the title. */
  prompt?: string;
};

export type PromptSuggestionsSkeletonOptions = {
  /** Number of card or chip placeholders before the real cardinality is known. */
  count?: number;
};

export type PromptSuggestionsProps = {
  /** Pass null while the suggestions are loading. */
  data: Array<PromptSuggestion> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: PromptSuggestionsSkeletonOptions;
  /** `cards` for an empty chat, `chips` for follow-ups under an answer. */
  variant?: "cards" | "chips";
  onSelect: (suggestion: PromptSuggestion, prompt: string) => void;
  /** Shows a refresh button (chips) that asks for new suggestions. */
  onRefresh?: () => void;
  refreshing?: boolean;
  heading?: string;
  /** UI strings, for translating. */
  labels?: Partial<PromptSuggestionsLabels>;
  className?: string;
};

export type PromptSuggestionsLabels = {
  /** Screen-reader announcement while the first set of suggestions is loading. */
  loading: string;
  /** List name for screen readers when there is no heading (cards). */
  suggestedPrompts: string;
  /** List name for screen readers when there is no heading (chips). */
  suggestedFollowUps: string;
  moreSuggestions: string;
  loadingSuggestions: string;
};

const defaultLabels: PromptSuggestionsLabels = {
  loading: "Loading suggestions",
  suggestedPrompts: "Suggested prompts",
  suggestedFollowUps: "Suggested follow-ups",
  moreSuggestions: "More suggestions",
  loadingSuggestions: "Loading new suggestions",
};

const STAGGER = 0.04;

/** Enter/exit animation props for one suggestion, staggered by position. */
const appear = (i: number) => ({
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_OUT, delay: i * STAGGER },
  },
  exit: { opacity: 0, transition: exit },
});

export function PromptSuggestions({
  data,
  loading = false,
  skeleton,
  ...props
}: PromptSuggestionsProps) {
  const scaffoldLabels = useLabels("prompt-suggestions", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <PromptSuggestionsLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <PromptSuggestionsSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <PromptSuggestionsLoaded {...props} data={data} />;
}

function PromptSuggestionsLoaded({
  data,
  variant = "cards",
  onSelect,
  onRefresh,
  refreshing = false,
  heading,
  labels: labelOverrides,
  className,
}: Omit<PromptSuggestionsProps, "data" | "loading" | "skeleton"> & {
  data: Array<PromptSuggestion>;
}) {
  const labels = useLabels("prompt-suggestions", defaultLabels, labelOverrides);
  const send = (s: PromptSuggestion) => onSelect(s, s.prompt ?? s.title);

  if (variant === "chips") {
    return (
      <MotionConfig reducedMotion="user">
        <div className={cn("flex w-full flex-col gap-2", className)}>
          {heading && (
            <p className="px-1 text-xs font-medium text-muted-foreground">{heading}</p>
          )}
          <ul
            aria-label={heading ?? labels.suggestedFollowUps}
            aria-busy={refreshing || undefined}
            className="flex flex-wrap items-center gap-1.5"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {data.map((s, i) => (
                <motion.li key={s.id} layout="position" {...appear(i)}>
                  <Button
                    variant="raised"
                    onClick={() => send(s)}
                    disabled={refreshing}
                    className="max-w-80 gap-1.5 pe-2.5 font-normal"
                  >
                    <span className="truncate">{s.title}</span>
                    <ArrowUpRight
                      weight="bold"
                      className="size-3 shrink-0 text-muted-foreground rtl:-scale-x-100"
                      aria-hidden="true"
                    />
                  </Button>
                </motion.li>
              ))}
            </AnimatePresence>
            {onRefresh && (
              <li>
                <IconButton
                  icon={ArrowClockwise}
                  iconWeight="bold"
                  label={labels.moreSuggestions}
                  onClick={onRefresh}
                  disabled={refreshing}
                  className={cn(
                    "[&_svg]:transition-transform",
                    refreshing &&
                      "[&_svg]:animate-spin motion-reduce:[&_svg]:animate-none",
                  )}
                />
              </li>
            )}
          </ul>
          <p role="status" aria-live="polite" className="sr-only">
            {refreshing ? labels.loadingSuggestions : ""}
          </p>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn("@container flex w-full max-w-xl flex-col gap-3", className)}>
        {heading && <p className="px-1 text-[0.9375rem] font-medium">{heading}</p>}
        <ul
          aria-label={heading ?? labels.suggestedPrompts}
          className="grid grid-cols-1 gap-2 @md:grid-cols-2"
        >
          {data.map((s, i) => (
            <motion.li key={s.id} {...appear(i)}>
              <Pressable
                onClick={() => send(s)}
                className="group flex h-full w-full items-center gap-3 rounded-[1.125rem] bg-surface p-1.5 pe-3.5 text-start hover:bg-surface-raised active:scale-[0.98]"
              >
                {s.icon && <IconTile icon={s.icon} />}
                <span className={cn("min-w-0 flex-1 py-1", !s.icon && "ps-2")}>
                  <span className="block truncate text-[0.8125rem] font-medium">
                    {s.title}
                  </span>
                  {s.hint && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {s.hint}
                    </span>
                  )}
                </span>
                <ArrowUpRight
                  weight="bold"
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-[opacity,translate] duration-150 ease-out group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                />
              </Pressable>
            </motion.li>
          ))}
        </ul>
      </div>
    </MotionConfig>
  );
}

const chipWidths = ["w-28", "w-36", "w-24", "w-32"];
const cardTitleWidths = ["w-2/3", "w-3/5", "w-3/4", "w-1/2"];
const cardHintWidths = ["w-1/2", "w-2/5", "w-3/5", "w-2/3"];

function PromptSuggestionsSkeleton({
  data,
  variant = "cards",
  onRefresh,
  heading,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<PromptSuggestionsProps, "loading">) {
  const labels = useLabels("prompt-suggestions", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.length ?? (variant === "chips" ? 3 : 4);

  if (variant === "chips") {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        {heading && (
          <p className="px-1 text-xs font-medium text-muted-foreground">{heading}</p>
        )}
        <SkeletonGroup
          label={labels.loading}
          className="flex flex-wrap items-center gap-1.5"
        >
          {Array.from({ length: count }, (_, i) => (
            <Skeleton
              key={i}
              className={cn("h-8 rounded-full", chipWidths[i % chipWidths.length])}
            />
          ))}
          {onRefresh && <Skeleton className="size-8 rounded-full" />}
        </SkeletonGroup>
      </div>
    );
  }

  return (
    <div className={cn("@container flex w-full max-w-xl flex-col gap-3", className)}>
      {heading && <p className="px-1 text-[0.9375rem] font-medium">{heading}</p>}
      <SkeletonGroup
        label={labels.loading}
        className="grid grid-cols-1 gap-2 @md:grid-cols-2"
      >
        {Array.from({ length: count }, (_, i) => {
          const staleShape = data?.length ? data[i % data.length] : undefined;
          const hasIcon = staleShape ? Boolean(staleShape.icon) : true;
          const hasHint = staleShape ? Boolean(staleShape.hint) : true;
          return (
            <div
              key={i}
              className="flex h-full items-center gap-3 rounded-[1.125rem] bg-surface p-1.5 pe-3.5"
            >
              {hasIcon && <Skeleton className="size-9 shrink-0 rounded-xl" />}
              <div
                className={cn(
                  "flex min-w-0 flex-1 flex-col gap-1.5 py-1",
                  !hasIcon && "ps-2",
                )}
              >
                <Skeleton
                  className={cn("h-3", cardTitleWidths[i % cardTitleWidths.length])}
                />
                {hasHint && (
                  <Skeleton
                    className={cn("h-2.5", cardHintWidths[i % cardHintWidths.length])}
                  />
                )}
              </div>
              <Skeleton className="size-3.5 shrink-0 rounded-full" />
            </div>
          );
        })}
      </SkeletonGroup>
    </div>
  );
}
