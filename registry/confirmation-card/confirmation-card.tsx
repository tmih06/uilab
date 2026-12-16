// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import {
  ArrowCounterClockwise,
  CheckCircle,
  Minus,
  Plus,
  SealCheck,
  Trash,
  Warning,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonLine,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextMorph } from "@/components/ui/text-morph";
import { StatusPill } from "@/components/ui/status-pill";
import { IconTile, Inset, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { enter, exit, spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type ConfirmationItem = {
  id: string;
  label: string;
  detail?: string;
  /** Price of one unit. */
  amount: number;
  quantity?: number;
  /** Shows a quantity stepper. */
  editable?: boolean;
  removable?: boolean;
};

export type ConfirmationStatus = "review" | "confirming" | "done";

export type ConfirmationCardSkeletonOptions = {
  /** Number of line item placeholders before the real cardinality is known. */
  count?: number;
};

export type ConfirmationCardProps = {
  /** Pass null while the action parameters are loading. */
  data: {
    title: string;
    subtitle?: string;
    items: Array<ConfirmationItem>;
    fees?: Array<{ label: string; amount: number }>;
    warnings?: Array<string>;
    /** Shown once done, e.g. a booking or deploy id. */
    reference?: string;
    /** Shown once done, e.g. "Today, 14:32". */
    doneAt?: string;
  } | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: ConfirmationCardSkeletonOptions;
  currency?: string;
  status?: ConfirmationStatus;
  onItemsChange?: (items: Array<ConfirmationItem>) => void;
  onConfirm?: (items: Array<ConfirmationItem>) => void;
  onEdit?: () => void;
  onCancel?: () => void;
  /** Shows an undo countdown after confirming. */
  onUndo?: () => void;
  undoSeconds?: number;
  confirmLabel?: string;
  doneLabel?: string;
  /** BCP 47 locale for amounts, e.g. `he-IL`. */
  locale?: string;
  /** UI strings, for translating the card. */
  labels?: Partial<ConfirmationCardLabels>;
  className?: string;
};

export type ConfirmationCardLabels = {
  /** Screen-reader announcement while the card is loading. */
  loading: string;
  quantity: (item: string) => string;
  decrease: string;
  increase: string;
  remove: (item: string) => string;
  subtotal: string;
  total: string;
  /** Read before each warning by screen readers. */
  warning: string;
  cancel: string;
  edit: string;
  confirming: string;
  /** Screen-reader status while confirming. */
  confirmingStatus: string;
  undo: string;
  undoTimeLeft: string;
  seconds: (n: number) => string;
  /** Countdown on the undo button. */
  secondsShort: (n: number) => string;
};

const defaultLabels: ConfirmationCardLabels = {
  loading: "Loading confirmation",
  quantity: (item) => `${item} quantity`,
  decrease: "Decrease",
  increase: "Increase",
  remove: (item) => `Remove ${item}`,
  subtotal: "Subtotal",
  total: "Total",
  warning: "Warning: ",
  cancel: "Cancel",
  edit: "Edit",
  confirming: "Confirming…",
  confirmingStatus: "Confirming",
  undo: "Undo",
  undoTimeLeft: "Time left to undo",
  seconds: (n) => `${n} seconds`,
  secondsShort: (n) => `${n}s`,
};

export function ConfirmationCard({
  data,
  loading = false,
  skeleton,
  ...props
}: ConfirmationCardProps) {
  const scaffoldLabels = useLabels("confirmation-card", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <ConfirmationCardLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <ConfirmationCardSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <ConfirmationCardLoaded {...props} data={data} />;
}

function ConfirmationCardLoaded({
  data,
  currency = "USD",
  status = "review",
  onItemsChange,
  onConfirm,
  onEdit,
  onCancel,
  onUndo,
  undoSeconds = 30,
  confirmLabel = "Confirm",
  doneLabel = "Done",
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<ConfirmationCardProps, "data" | "loading" | "skeleton"> & {
  data: NonNullable<ConfirmationCardProps["data"]>;
}) {
  const locale = useLocale(localeProp);
  const labels = useLabels("confirmation-card", defaultLabels, labelOverrides);
  const money = (n: number) =>
    n.toLocaleString(locale, { style: "currency", currency, maximumFractionDigits: 2 });
  const items = data.items;
  const subtotal = items.reduce((n, i) => n + i.amount * (i.quantity ?? 1), 0);
  const total = subtotal + (data.fees ?? []).reduce((n, f) => n + f.amount, 0);
  const update = (id: string, change: Partial<ConfirmationItem> | null) =>
    onItemsChange?.(
      change === null
        ? items.filter((i) => i.id !== id)
        : items.map((i) => (i.id === id ? { ...i, ...change } : i)),
    );

  return (
    <MotionConfig reducedMotion="user">
      <Shell aria-label={data.title} className={cn("max-w-md", className)}>
        <AnimatePresence mode="popLayout" initial={false}>
          {status === "done" ? (
            <Done
              key="done"
              data={data}
              total={money(total)}
              label={doneLabel}
              labels={labels}
              onUndo={onUndo}
              undoSeconds={undoSeconds}
            />
          ) : (
            <motion.div key="review" exit={{ opacity: 0, transition: exit }}>
              <ShellHeader icon={SealCheck} title={data.title} subtitle={data.subtitle} />
              <Panel>
                <ul className="px-2 pt-2">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.li
                        key={item.id}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto", transition: spring }}
                        exit={{ opacity: 0, height: 0, transition: exit }}
                        className="overflow-hidden"
                      >
                        <div className="flex items-center gap-3 rounded-xl px-2 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm @max-[22rem]:line-clamp-2 @max-[22rem]:whitespace-normal">
                              {item.label}
                            </p>
                            {item.detail && (
                              <p className="truncate text-xs text-muted-foreground @max-[22rem]:line-clamp-2 @max-[22rem]:whitespace-normal">
                                {item.detail}
                              </p>
                            )}
                          </div>
                          {item.editable && (
                            <div
                              role="group"
                              aria-label={labels.quantity(item.label)}
                              className="flex items-center gap-1 rounded-full bg-tint-soft p-0.5"
                            >
                              <IconButton
                                icon={Minus}
                                iconWeight="bold"
                                label={labels.decrease}
                                variant="quiet"
                                size="sm"
                                className="size-7"
                                disabled={
                                  (item.quantity ?? 1) <= 1 || status !== "review"
                                }
                                onClick={() =>
                                  update(item.id, { quantity: (item.quantity ?? 1) - 1 })
                                }
                              />
                              <span className="w-5 text-center font-mono text-xs tabular-nums">
                                <TextMorph value={String(item.quantity ?? 1)} />
                              </span>
                              <IconButton
                                icon={Plus}
                                iconWeight="bold"
                                label={labels.increase}
                                variant="quiet"
                                size="sm"
                                className="size-7"
                                disabled={status !== "review"}
                                onClick={() =>
                                  update(item.id, { quantity: (item.quantity ?? 1) + 1 })
                                }
                              />
                            </div>
                          )}
                          <span className="min-w-20 text-end font-mono text-[0.8125rem] tabular-nums">
                            <TextMorph
                              value={money(item.amount * (item.quantity ?? 1))}
                            />
                          </span>
                          {item.removable && (
                            <IconButton
                              icon={Trash}
                              label={labels.remove(item.label)}
                              variant="quiet"
                              size="sm"
                              disabled={status !== "review"}
                              onClick={() => update(item.id, null)}
                            />
                          )}
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <dl className="mx-4 flex flex-col gap-1.5 py-3 text-[0.8125rem]">
                  {[
                    { label: labels.subtotal, amount: subtotal },
                    ...(data.fees ?? []),
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex justify-between text-muted-foreground"
                    >
                      <dt>{row.label}</dt>
                      <dd className="font-mono tabular-nums">
                        <TextMorph value={money(row.amount)} />
                      </dd>
                    </div>
                  ))}
                  <div className="flex items-baseline justify-between pt-1.5">
                    <dt className="font-medium">{labels.total}</dt>
                    <dd className="font-mono text-lg font-medium tabular-nums">
                      <TextMorph value={money(total)} />
                    </dd>
                  </div>
                </dl>
                {data.warnings?.length ? (
                  <div className="flex flex-col gap-1.5 px-2 pb-2">
                    {data.warnings.map((w) => (
                      <Inset
                        key={w}
                        className="flex items-start gap-2 bg-warning/10 px-3 py-2 text-[0.8125rem] text-warning"
                      >
                        <Warning
                          weight="fill"
                          className="mt-0.5 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          <span className="sr-only">{labels.warning}</span>
                          {w}
                        </span>
                      </Inset>
                    ))}
                  </div>
                ) : null}
              </Panel>
              <div className="flex items-center justify-end gap-1.5 pt-1.5">
                {onCancel && (
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={onCancel}
                    disabled={status !== "review"}
                  >
                    {labels.cancel}
                  </Button>
                )}
                {onEdit && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onEdit}
                    disabled={status !== "review"}
                  >
                    {labels.edit}
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  loading={status === "confirming"}
                  disabled={!items.length}
                  onClick={() => onConfirm?.(items)}
                >
                  {status === "confirming" ? (
                    labels.confirming
                  ) : (
                    <>
                      {confirmLabel} · <span dir="ltr">{money(total)}</span>
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p role="status" aria-live="polite" className="sr-only">
          {status === "confirming"
            ? labels.confirmingStatus
            : status === "done"
              ? `${doneLabel}, ${money(total)}`
              : ""}
        </p>
      </Shell>
    </MotionConfig>
  );
}

function Done({
  data,
  total,
  label,
  labels,
  onUndo,
  undoSeconds,
}: {
  data: NonNullable<ConfirmationCardProps["data"]>;
  total: string;
  label: string;
  labels: ConfirmationCardLabels;
  onUndo?: () => void;
  undoSeconds: number;
}) {
  const [left, setLeft] = useState(undoSeconds);
  useEffect(() => {
    if (!onUndo) {
      return;
    }
    const timer = setInterval(() => setLeft((n) => Math.max(n - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [onUndo]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: enter }}
    >
      <Panel className="flex items-center gap-3 p-3">
        <IconTile icon={CheckCircle} className="bg-positive/15 text-positive" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.9375rem] font-medium">{data.title}</p>
          <p className="truncate text-[0.8125rem] text-muted-foreground">
            {data.reference && <span className="font-mono">{data.reference} · </span>}
            {data.doneAt ?? total}
          </p>
        </div>
        <StatusPill tone="positive" icon={CheckCircle}>
          {label}
        </StatusPill>
      </Panel>
      <AnimatePresence initial={false}>
        {onUndo && left > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: enter }}
            exit={{ opacity: 0, transition: exit }}
            className="flex items-center gap-3 ps-3 pt-1.5"
          >
            <ProgressBar
              value={left}
              max={undoSeconds}
              size="sm"
              tone="neutral"
              label={labels.undoTimeLeft}
              valueText={labels.seconds(left)}
              className="flex-1"
            />
            <Button
              variant="quiet"
              size="sm"
              icon={ArrowCounterClockwise}
              iconWeight="bold"
              onClick={onUndo}
            >
              {labels.undo} · <TextMorph value={labels.secondsShort(left)} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Skeleton line for spots where a `<div>` would be invalid HTML, like inside the header's `<h3>`. */
// Deterministic variation, so rows don't all end at the same edge.
const labelWidths = ["w-32", "w-28", "w-36", "w-24"];

function ConfirmationCardSkeleton({
  data,
  onEdit,
  onCancel,
  confirmLabel = "Confirm",
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<ConfirmationCardProps, "loading">) {
  const labels = useLabels("confirmation-card", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.items.length ?? 3;
  const feeRows = data ? (data.fees?.length ?? 0) : 2;

  return (
    <Shell className={cn("max-w-md", className)}>
      <ShellHeader
        icon={SealCheck}
        title={<SkeletonLine className="h-4 w-40" />}
        subtitle={<SkeletonLine className="h-3 w-28" />}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel>
          <ul className="px-2 pt-2">
            {Array.from({ length: count }, (_, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton
                    className={cn("h-3.5", labelWidths[i % labelWidths.length])}
                  />
                  <Skeleton className="h-2.5 w-20" />
                </span>
                <span className="flex min-w-20 justify-end">
                  <Skeleton className="h-3.5 w-14" />
                </span>
              </li>
            ))}
          </ul>
          <div className="mx-4 flex flex-col gap-1.5 py-3">
            {Array.from({ length: feeRows + 1 }, (_, i) => (
              <div key={i} className="flex justify-between">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
            <div className="flex items-baseline justify-between pt-1.5">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-5 w-20" />
            </div>
          </div>
        </Panel>
      </SkeletonGroup>
      {/* Real actions, disabled while the parameters they would act on are
          missing — inert, and distinct from the confirming spinner. */}
      <div className="flex items-center justify-end gap-1.5 pt-1.5">
        {onCancel && (
          <Button variant="quiet" size="sm" disabled>
            {labels.cancel}
          </Button>
        )}
        {onEdit && (
          <Button variant="secondary" size="sm" disabled>
            {labels.edit}
          </Button>
        )}
        <Button variant="primary" size="sm" disabled>
          {confirmLabel}
        </Button>
      </div>
    </Shell>
  );
}
