// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { CalendarCheck, CalendarDots, CheckCircle, Sparkle } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useRef, useState } from "react";
import { Button, Pressable } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonLine,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Segmented } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import { IconTile, Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type Slot = {
  id: string;
  /** ISO date, e.g. "2026-11-10". */
  day: string;
  /** 24h "HH:MM" in `timeZone`. */
  start: string;
  end: string;
  busy?: boolean;
  /** The slot the agent recommends. */
  suggested?: boolean;
};

export type SlotZone = { label: string; /** Hours from UTC. */ offset: number };

export type SlotPickerData = {
  title?: string;
  slots: Array<Slot>;
  timeZone: SlotZone;
  attendeeZone?: SlotZone;
};

export type SlotPickerSkeletonOptions = {
  /** Placeholder rows per day column. Defaults to the stale per-day count, then 4. */
  count?: number;
};

export type SlotPickerProps = {
  /**
   * Slots and zones. Pass null while they load — the picker renders a
   * layout-preserving skeleton. An empty slots array is valid: no availability.
   */
  data: SlotPickerData | null;
  variant?: "week" | "day";
  /** Force the skeleton while refetching, even with stale data at hand. */
  loading?: boolean;
  /** Shape hints for the loading skeleton. */
  skeleton?: SlotPickerSkeletonOptions;
  selectedId?: string | null;
  onSelect?: (slot: Slot | null) => void;
  onConfirm?: (slot: Slot) => void;
  /** Set to show the confirmed summary from outside. */
  confirmedId?: string | null;
  onChange?: () => void;
  /** BCP 47 locale for day names and dates, e.g. `he-IL`. */
  locale?: string;
  /** UI strings, for translating the picker. */
  labels?: Partial<SlotPickerLabels>;
  className?: string;
};

export type SlotPickerLabels = {
  /** Announced while the slots load. */
  loading: string;
  /** Default title when `data.title` is not set. */
  pickTime: string;
  timesIn: (zone: string) => string;
  theirTime: string;
  day: string;
  availableTimes: string;
  /** Spoken name of a slot button. */
  slot: (
    day: string,
    time: string,
    state: { busy?: boolean; suggested?: boolean },
  ) => string;
  duration: (minutes: number) => string;
  suggested: string;
  busy: string;
  confirm: string;
  selected: (day: string, time: string) => string;
  meetingTime: string;
  inviteSent: string;
  pickAnother: string;
  confirmed: (day: string, time: string) => string;
};

const defaultLabels: SlotPickerLabels = {
  loading: "Loading available times",
  pickTime: "Pick a time",
  timesIn: (zone) => `Times in ${zone}`,
  theirTime: "Their time",
  day: "Day",
  availableTimes: "Available times",
  slot: (day, time, { busy, suggested }) =>
    `${day} ${time}${busy ? ", busy" : ""}${suggested ? ", suggested" : ""}`,
  duration: (minutes) => `${minutes} min`,
  suggested: "Suggested",
  busy: "Busy",
  confirm: "Confirm",
  selected: (day, time) => `Selected ${day} ${time}`,
  meetingTime: "Meeting time",
  inviteSent: "Invite sent",
  pickAnother: "Pick another time",
  confirmed: (day, time) => `Confirmed ${day} ${time}`,
};

/** Structural check for HTML elements; `instanceof` is realm-dependent and disallowed. */
function isHTMLElement(value: Element | null): value is HTMLElement {
  return value !== null && "offsetTop" in value;
}

const pad = (n: number) => String(n).padStart(2, "0");
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const shift = (t: string, hours: number) => {
  const m = (minutes(t) + hours * 60 + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
const dayDate = (day: string) => new Date(`${day}T00:00:00`);
const weekday = (day: string, locale: string) =>
  dayDate(day).toLocaleDateString(locale, { weekday: "short" });
const formatDay = (day: string, locale: string) =>
  dayDate(day).toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const striped =
  "bg-[image:repeating-linear-gradient(-45deg,rgb(128_128_128/0.14)_0_3px,transparent_3px_7px)]";

export function SlotPicker({
  data,
  loading = false,
  skeleton,
  ...props
}: SlotPickerProps) {
  const scaffoldLabels = useLabels("slot-picker", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <SlotPickerLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <SlotPickerSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <SlotPickerLoaded {...props} data={data} />;
}

function SlotPickerLoaded({
  data,
  variant = "week",
  selectedId: selectedProp,
  onSelect,
  onConfirm,
  confirmedId: confirmedProp,
  onChange,
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<SlotPickerProps, "data" | "loading" | "skeleton"> & { data: SlotPickerData }) {
  const locale = useLocale(localeProp);
  const labels = useLabels("slot-picker", defaultLabels, labelOverrides);
  const dayLabel = (day: string) => formatDay(day, locale);
  const [innerSelected, setInnerSelected] = useState<string | null>(null);
  const selectedId = selectedProp !== undefined ? selectedProp : innerSelected;
  const [innerConfirmed, setInnerConfirmed] = useState<string | null>(null);
  const confirmedId = confirmedProp !== undefined ? confirmedProp : innerConfirmed;
  const [theirs, setTheirs] = useState(false);
  const days = [...new Set(data.slots.map((s) => s.day))].sort();
  // The day tab follows the selected slot until the viewer picks a day.
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const zone = theirs && data.attendeeZone ? data.attendeeZone : data.timeZone;
  const delta = zone.offset - data.timeZone.offset;
  const time = (s: Slot) => `${shift(s.start, delta)}–${shift(s.end, delta)}`;
  const selected = data.slots.find((s) => s.id === selectedId);
  const activeDay = pickedDay ?? selected?.day ?? days[0];
  const confirmed = data.slots.find((s) => s.id === confirmedId);

  const select = (slot: Slot | null) => {
    setInnerSelected(slot?.id ?? null);
    onSelect?.(slot);
  };

  const columns = (variant === "week" ? days.slice(0, 5) : [activeDay]).map((day) =>
    data.slots
      .filter((s) => s.day === day)
      .sort((a, b) => minutes(a.start) - minutes(b.start)),
  );

  // Arrow keys move between slots like a grid: up/down within a day, left/right across days.
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    // Days run right to left in RTL, so the horizontal arrows swap.
    const back = getComputedStyle(e.currentTarget).direction === "rtl" ? 1 : -1;
    const move = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [back, 0],
      ArrowRight: [-back, 0],
    }[e.key];
    const active = document.activeElement;
    const at = isHTMLElement(active)
      ? active.dataset.cell?.split(":").map(Number)
      : undefined;
    if (!move || !at) {
      return;
    }
    e.preventDefault();
    const col = Math.min(Math.max(at[0] + move[0], 0), columns.length - 1);
    const row = Math.min(Math.max(at[1] + move[1], 0), columns[col].length - 1);
    grid.current?.querySelector<HTMLElement>(`[data-cell="${col}:${row}"]`)?.focus();
  };

  if (confirmed) {
    return (
      <MotionConfig reducedMotion="user">
        <Shell aria-label={labels.meetingTime} className={cn("max-w-md", className)}>
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: enter }}
          >
            <Panel className="flex items-center gap-3 p-3">
              <IconTile icon={CalendarCheck} className="bg-positive/15 text-positive" />
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem] font-medium">{dayLabel(confirmed.day)}</p>
                <p className="font-mono text-[0.8125rem] text-muted-foreground tabular-nums">
                  <span dir="ltr">{time(confirmed)}</span> · {zone.label}
                </p>
              </div>
              <StatusPill tone="positive" icon={CheckCircle}>
                {labels.inviteSent}
              </StatusPill>
            </Panel>
          </motion.div>
          <div className="flex justify-end pt-1.5">
            <Button
              variant="quiet"
              size="sm"
              onClick={() => {
                setInnerConfirmed(null);
                onChange?.();
              }}
            >
              {labels.pickAnother}
            </Button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {labels.confirmed(dayLabel(confirmed.day), time(confirmed))}
          </p>
        </Shell>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Shell
        aria-label={data.title ?? labels.pickTime}
        className={cn("max-w-xl", className)}
      >
        <ShellHeader
          icon={CalendarDots}
          title={data.title ?? labels.pickTime}
          subtitle={labels.timesIn(zone.label)}
          aside={
            data.attendeeZone && (
              <Switch
                label={
                  <span className="text-[0.8125rem] text-muted-foreground @max-[22rem]:sr-only">
                    {labels.theirTime}
                  </span>
                }
                checked={theirs}
                onCheckedChange={setTheirs}
              />
            )
          }
        />
        <Panel className="p-3">
          {variant === "day" && (
            <Segmented
              label={labels.day}
              size="sm"
              className="mb-3"
              value={activeDay}
              onValueChange={(d) => setPickedDay(d)}
              options={days.map((d) => ({
                value: d,
                label: weekday(d, locale),
              }))}
            />
          )}
          <div
            ref={grid}
            role="group"
            aria-label={labels.availableTimes}
            onKeyDown={onKeyDown}
            className={cn(
              "grid gap-2 @max-[22rem]:gap-1.5",
              variant === "week" ? "grid-cols-5" : "grid-cols-1",
            )}
          >
            {columns.map((slots, col) => (
              <div
                key={col}
                role="group"
                aria-label={dayLabel(slots[0]?.day ?? days[col])}
                className="flex min-w-0 flex-col gap-1.5"
              >
                {variant === "week" && (
                  <p
                    aria-hidden="true"
                    className="pb-1 text-center text-xs text-muted-foreground"
                  >
                    <span className="block font-medium text-foreground">
                      {weekday(slots[0]?.day ?? days[col], locale)}
                    </span>
                    {dayDate(slots[0]?.day ?? days[col]).getDate()}
                  </p>
                )}
                {slots.map((slot, row) => {
                  const active = slot.id === selectedId;
                  return (
                    <Pressable
                      press={!slot.busy}
                      key={slot.id}
                      data-cell={`${col}:${row}`}
                      aria-pressed={active}
                      aria-disabled={slot.busy}
                      aria-label={labels.slot(dayLabel(slot.day), time(slot), slot)}
                      tabIndex={
                        active || (!selectedId && col === 0 && row === 0) ? 0 : -1
                      }
                      onClick={() => !slot.busy && select(active ? null : slot)}
                      className={cn(
                        "relative flex h-9 items-center justify-center gap-1.5 rounded-full px-2 font-mono text-xs tabular-nums @max-[22rem]:px-1",
                        variant === "day" && "justify-between px-3.5",
                        slot.busy
                          ? cn(
                              "cursor-not-allowed text-muted-foreground/60 line-through",
                              striped,
                            )
                          : active
                            ? "bg-brand text-white"
                            : "bg-tint hover:bg-tint-strong",
                      )}
                    >
                      <span dir="ltr" className="truncate">
                        {variant === "week" ? shift(slot.start, delta) : time(slot)}
                      </span>
                      {variant === "day" && (
                        <span className="font-sans text-[0.6875rem] opacity-70">
                          {labels.duration(minutes(slot.end) - minutes(slot.start))}
                        </span>
                      )}
                      {slot.suggested && !slot.busy && (
                        <Sparkle
                          weight="fill"
                          aria-hidden="true"
                          className={cn(
                            "absolute end-1 top-1 size-2.5",
                            active ? "text-white" : "text-brand",
                          )}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-3 px-1 text-[0.6875rem] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Sparkle weight="fill" aria-hidden="true" className="size-3 text-brand" />{" "}
              {labels.suggested}
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className={cn("h-2 w-3 rounded-sm", striped)} />{" "}
              {labels.busy}
            </span>
          </p>
        </Panel>
        <AnimatePresence initial={false}>
          {selected && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{
                height: "auto",
                opacity: 1,
                transition: { duration: 0.22, ease: EASE_OUT },
              }}
              exit={{ height: 0, opacity: 0, transition: exit }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 ps-3 pe-px pt-1.5 pb-px">
                <p className="min-w-0 truncate text-[0.8125rem]">
                  <span className="font-medium">{dayLabel(selected.day)}</span>{" "}
                  <span
                    dir="ltr"
                    className="font-mono text-muted-foreground tabular-nums"
                  >
                    {time(selected)}
                  </span>
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setInnerConfirmed(selected.id);
                    onConfirm?.(selected);
                  }}
                >
                  {labels.confirm}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p role="status" aria-live="polite" className="sr-only">
          {selected ? labels.selected(dayLabel(selected.day), time(selected)) : ""}
        </p>
      </Shell>
    </MotionConfig>
  );
}

/** Skeleton line for spots where a `<div>` would be invalid HTML, like inside the header's `<p>`. */
function SlotPickerSkeleton({
  data,
  variant = "week",
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<SlotPickerProps, "loading">) {
  const labels = useLabels("slot-picker", defaultLabels, labelOverrides);

  // Refetching with stale slots mirrors the stale shape — same days, same rows
  // per day — but never the stale times. A first load shows a uniform week.
  const staleDays = data ? [...new Set(data.slots.map((s) => s.day))].sort() : [];
  const columns =
    variant === "week" ? (staleDays.length > 0 ? Math.min(staleDays.length, 5) : 5) : 1;
  const rows = (col: number) => {
    if (skeleton?.count !== null && skeleton?.count !== undefined) {
      return skeleton.count;
    }
    if (data && staleDays[col]) {
      const n = data.slots.filter((s) => s.day === staleDays[col]).length;
      if (n > 0) {
        return Math.min(n, 8);
      }
    }
    return 4;
  };

  return (
    <Shell aria-label={labels.pickTime} className={cn("max-w-xl", className)}>
      <ShellHeader
        icon={CalendarDots}
        title={labels.pickTime}
        subtitle={<SkeletonLine className="h-3 w-28" />}
        aside={
          data?.attendeeZone ? (
            <span className="flex items-center gap-2" aria-hidden="true">
              <SkeletonLine className="h-3 w-12" />
              <Skeleton className="h-5 w-9 rounded-full" />
            </span>
          ) : undefined
        }
      />
      <SkeletonGroup label={labels.loading}>
        <Panel className="p-3">
          {variant === "day" && <Skeleton className="mb-3 h-8 w-full rounded-full" />}
          <div
            className={cn(
              "grid gap-2 @max-[22rem]:gap-1.5",
              variant === "week" ? "grid-cols-5" : "grid-cols-1",
            )}
          >
            {Array.from({ length: columns }, (_, col) => (
              <div key={col} className="flex min-w-0 flex-col gap-1.5">
                {variant === "week" && (
                  <div
                    aria-hidden="true"
                    className="flex flex-col items-center gap-1 pb-1"
                  >
                    <Skeleton className="h-3 w-8" />
                    <Skeleton className="h-2.5 w-4" />
                  </div>
                )}
                {Array.from({ length: rows(col) }, (_, row) => (
                  <Skeleton key={row} className="h-9 w-full rounded-full" />
                ))}
              </div>
            ))}
          </div>
          {/* The legend is static chrome — it means the same loaded or not. */}
          <p className="mt-3 flex items-center gap-3 px-1 text-[0.6875rem] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Sparkle weight="fill" aria-hidden="true" className="size-3 text-brand" />{" "}
              {labels.suggested}
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className={cn("h-2 w-3 rounded-sm", striped)} />{" "}
              {labels.busy}
            </span>
          </p>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
