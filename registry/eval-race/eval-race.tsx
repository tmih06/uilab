// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { FlagCheckered } from "@phosphor-icons/react";
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import {
  IconTile,
  Panel,
  Shell,
  ShellHeader,
  shellHeader,
} from "@/components/ui/surface";
import { spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type EvalRacer = {
  id: string;
  /** Short name drawn in the standings, e.g. a model id. */
  label: string;
  /** Full name for screen readers. Defaults to `label`. */
  name?: string;
  /** Cases scored so far, `0…total`. */
  scored: number;
  /** Duration of each completed lap, in seconds. */
  laps?: Array<number>;
};

export type EvalRaceLabels = {
  /** Screen-reader announcement while the race is loading. */
  loading: string;
  /** Default subtitle. */
  subtitle: (models: number, cases: number) => string;
  /** Headline: the leader's name is bolded wherever it appears. */
  leaderLine: (
    name: string,
    state: "wins" | "finished" | "leads",
    margin: string,
  ) => string;
  byLaps: (laps: number) => string;
  byCases: (cases: number) => string;
  byTime: (time: string) => string;
  noRacers: string;
  /** Under the big count; `perLap` comes formatted. */
  casesScored: (perLap: string) => string;
  final: string;
  live: string;
  lapOf: (lap: number, laps: number) => string;
  /** Inside the track, before " / laps". */
  lap: (lap: number) => string;
  fastestLap: (name: string) => string;
  firstLap: (perLap: number) => string;
  /** Standings column heads. */
  columns: {
    pos: string;
    model: string;
    laps: string;
    gap: string;
    last: string;
    best: string;
  };
  position: (rank: number) => string;
  leader: string;
  lapsBehind: (laps: number) => string;
  /** Screen reader text. */
  standingsAria: (title: string) => string;
  table: {
    position: string;
    model: string;
    scored: string;
    lap: string;
    gap: string;
    last: string;
    best: string;
  };
  of: (value: number, total: number) => string;
  finished: string;
  none: string;
  focused: (
    rank: number,
    name: string,
    scored: number,
    total: number,
    gap: string,
  ) => string;
  status: (name: string, final: boolean) => string;
};

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const defaultLabels: EvalRaceLabels = {
  loading: "Loading eval race",
  subtitle: (models, cases) => `${plural(models, "model")} · ${cases} cases`,
  leaderLine: (name, state, margin) =>
    `${name} ${state === "wins" ? "wins" : state === "finished" ? "finished first" : "leads"}${margin ? ` ${margin}` : ""}`,
  byLaps: (laps) => `by ${plural(laps, "lap")}`,
  byCases: (cases) => `by ${plural(cases, "case")}`,
  byTime: (time) => `by ${time}`,
  noRacers: "No racers yet",
  casesScored: (perLap) => `Cases scored · 1 lap = ${perLap}`,
  final: "Final",
  live: "Live",
  lapOf: (lap, laps) => `Lap ${lap} of ${laps}`,
  lap: (lap) => `Lap ${lap}`,
  fastestLap: (name) => `Fastest lap · ${name}`,
  firstLap: (perLap) => `First lap · ${perLap} cases`,
  columns: {
    pos: "Pos",
    model: "Model",
    laps: "Laps",
    gap: "Gap",
    last: "Last",
    best: "Best",
  },
  position: (rank) => `P${rank}`,
  leader: "Leader",
  lapsBehind: (laps) => `+${plural(laps, "lap")}`,
  standingsAria: (title) => `${title} standings. Use arrow keys to read each model.`,
  table: {
    position: "Position",
    model: "Model",
    scored: "Cases scored",
    lap: "Lap",
    gap: "Gap",
    last: "Last lap",
    best: "Best lap",
  },
  of: (value, total) => `${value} of ${total}`,
  finished: "Finished",
  none: "None",
  focused: (rank, name, scored, total, gap) =>
    `Position ${rank}, ${name}, ${scored} of ${total} cases, ${gap}`,
  status: (name, final) => `${name} ${final ? "wins" : "leads"}`,
};

export type EvalRaceSkeletonOptions = {
  /** Number of racer-row placeholders before the real cardinality is known. */
  count?: number;
};

export type EvalRaceProps = {
  /** Pass null while the race configuration is loading. */
  racers: Array<EvalRacer> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: EvalRaceSkeletonOptions;
  /** Cases in the eval set; the finish. */
  total: number;
  /** Cases per lap of the track. */
  perLap: number;
  title?: string;
  subtitle?: string;
  /** `race` puts the track first; `standings` leads with the table. */
  layout?: "race" | "standings";
  /** Defaults to final once every racer has scored `total`. */
  status?: "live" | "final";
  formatTime?: (seconds: number) => string;
  /** BCP 47 locale for counts. */
  locale?: string;
  /** Your own UI strings, for translating. */
  labels?: Partial<EvalRaceLabels>;
  /** Called when a racer is hovered or reached with the arrow keys. */
  onSelect?: (id: string | null) => void;
  className?: string;
};

type Standing = EvalRacer & {
  rank: number;
  done: boolean;
  lap: number;
  best: number | null;
  last: number | null;
  /** Cases behind the leader. */
  behind: number;
  gap: string;
};

const ROW = 40;
const round = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: Array<number> = []) => xs.reduce((a, b) => a + b, 0);
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  // null until measured, so the track draws once at its real size.
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    setWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width ?? 400, width !== null] as const;
}

/** Stadium-shaped track: two straights and two half circles around (mid, cy). */
function stadium(width: number, height: number, margin: number) {
  const r = (height - 2 * margin) / 2;
  const cy = height / 2;
  const x0 = margin + r;
  const x1 = width - margin - r;
  const mid = width / 2;
  const straight = Math.max(x1 - x0, 0);
  const arc = Math.PI * r;
  const perimeter = 2 * straight + 2 * arc;

  /** Point `laps` around, clockwise from the start line at the bottom centre. */
  const at = (laps: number, rad = r): [number, number] => {
    let s = (((laps % 1) + 1) % 1) * perimeter;
    if (s < straight / 2) {
      return [mid - s, cy + rad];
    }
    s -= straight / 2;
    if (s < arc) {
      const a = Math.PI / 2 + s / r;
      return [x0 + rad * Math.cos(a), cy + rad * Math.sin(a)];
    }
    s -= arc;
    if (s < straight) {
      return [x0 + s, cy - rad];
    }
    s -= straight;
    if (s < arc) {
      const a = -Math.PI / 2 + s / r;
      return [x1 + rad * Math.cos(a), cy + rad * Math.sin(a)];
    }
    return [x1 - (s - arc), cy + rad];
  };

  const path = (rad = r) => {
    const [a, b, c, d] = [mid, x0, x1, rad].map(round);
    const [top, bottom] = [round(cy - rad), round(cy + rad)];
    return `M${a} ${bottom}H${b}A${d} ${d} 0 0 1 ${b} ${top}H${c}A${d} ${d} 0 0 1 ${c} ${bottom}Z`;
  };

  return { r, cy, mid, perimeter, at, path };
}

type Track = ReturnType<typeof stadium>;

function rankRacers(
  racers: Array<EvalRacer>,
  total: number,
  perLap: number,
  formatTime: (s: number) => string,
  t: EvalRaceLabels,
): Array<Standing> {
  const laps = Math.ceil(total / perLap);
  const sorted = racers
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.scored - a.r.scored || sum(a.r.laps) - sum(b.r.laps) || a.i - b.i)
    .map(({ r }) => r);
  const lead = sorted[0];
  return sorted.map((r, rank) => {
    const behind = lead ? lead.scored - r.scored : 0;
    const time = sum(r.laps) - sum(lead?.laps);
    const lapped = Math.floor(behind / perLap);
    const gap =
      rank === 0
        ? t.leader
        : lapped > 0
          ? t.lapsBehind(lapped)
          : behind > 0
            ? `+${behind}`
            : time > 0
              ? `+${formatTime(time)}`
              : "+0";
    const last = r.laps?.at(-1) ?? null;
    return {
      ...r,
      rank,
      done: r.scored >= total,
      lap: Math.min(Math.floor(r.scored / perLap) + 1, laps),
      best: r.laps?.length ? Math.min(...r.laps) : null,
      last,
      behind,
      gap,
    };
  });
}

/**
 * Several models scoring the same eval set, drawn as a race: one lap of the
 * track per `perLap` cases, numbered markers for positions, and standings
 * with gaps, lapped runners and the fastest lap.
 */
export function EvalRace({ racers, loading = false, skeleton, ...props }: EvalRaceProps) {
  if (loading || racers === null) {
    return <EvalRaceSkeleton {...props} racers={racers} skeleton={skeleton} />;
  }
  return <EvalRaceLoaded {...props} racers={racers} />;
}

function EvalRaceLoaded({
  racers,
  total,
  perLap,
  title = "Eval race",
  subtitle,
  layout = "race",
  status,
  formatTime = (s) => `${s.toFixed(1)}s`,
  locale: localeProp,
  labels: labelOverrides,
  onSelect,
  className,
}: Omit<EvalRaceProps, "racers" | "loading" | "skeleton"> & {
  racers: Array<EvalRacer>;
}) {
  const locale = useLocale(localeProp);
  const t = useLabels("eval-race", defaultLabels, labelOverrides);
  const [active, setActive] = useState<string | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const laps = Math.max(Math.ceil(total / perLap), 1);
  const standings = rankRacers(racers, total, perLap, formatTime, t);
  const leader = standings[0];
  const second = standings[1];
  const final = status ? status === "final" : standings.every((s) => s.done);

  const fastest = standings
    .filter((s) => s.best !== null)
    .sort((a, b) => (a.best ?? 0) - (b.best ?? 0))[0];

  const margin = !second
    ? ""
    : second.behind >= perLap
      ? t.byLaps(Math.floor(second.behind / perLap))
      : second.behind > 0
        ? t.byCases(second.behind)
        : second.gap.startsWith("+") && second.gap !== "+0"
          ? t.byTime(second.gap.slice(1))
          : "";
  const leaderLine = leader
    ? t.leaderLine(
        leader.label,
        leader.done ? (final ? "wins" : "finished") : "leads",
        margin,
      )
    : t.noRacers;
  const nameAt = leader ? leaderLine.indexOf(leader.label) : -1;

  const select = (id: string | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(id);
    onSelect?.(id);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const n = standings.length;
    if (!n) {
      return;
    }
    const index = standings.findIndex((s) => s.id === active);
    // Left and right swap meaning in right-to-left layouts.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = index + 1;
    const backward = (index < 0 ? n : index) - 1;
    const keys = {
      ArrowDown: forward,
      ArrowUp: backward,
      ArrowRight: rtl ? backward : forward,
      ArrowLeft: rtl ? forward : backward,
      Home: 0,
      End: n - 1,
    } satisfies Record<string, number>;
    if (event.key === "Escape") {
      return select(null, true);
    }
    if (!isKeyOf(event.key, keys)) {
      return;
    }
    event.preventDefault();
    select(standings[(keys[event.key] + n) % n].id, true);
  };

  const focused = standings.find((s) => s.id === active);
  const compact = layout === "standings";

  const headline = (
    <div className="min-w-0">
      <p className="text-[0.8125rem] text-pretty text-muted-foreground">
        {leader && nameAt >= 0 ? (
          <>
            {leaderLine.slice(0, nameAt)}
            <span className="font-medium text-foreground">{leader.label}</span>
            {leaderLine.slice(nameAt + leader.label.length)}
          </>
        ) : (
          leaderLine
        )}
      </p>
      <p className="mt-0.5 text-[1.75rem] leading-9 font-medium tracking-tight tabular-nums">
        <bdi dir="ltr">
          {(leader?.scored ?? 0).toLocaleString(locale)}
          <span className="text-lg text-muted-foreground">
            {" "}
            / {total.toLocaleString(locale)}
          </span>
        </bdi>
      </p>
      <p className="text-xs text-muted-foreground">
        {t.casesScored(perLap.toLocaleString(locale))}
      </p>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-xl", className)}>
        <ShellHeader
          icon={FlagCheckered}
          title={title}
          subtitle={subtitle ?? t.subtitle(racers.length, total)}
          aside={
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {final ? (
                <FlagCheckered weight="fill" aria-hidden="true" className="size-3.5" />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-brand motion-safe:animate-pulse"
                />
              )}
              {final ? t.final : compact ? t.lapOf(leader?.lap ?? 1, laps) : t.live}
            </span>
          }
        />
        <Panel className="p-4 @max-sm:p-3">
          {compact ? (
            <div className="flex items-center justify-between gap-4">
              {headline}
              <TrackView
                standings={standings}
                perLap={perLap}
                active={active}
                mini
                className="w-[34%] max-w-44 shrink-0"
              />
            </div>
          ) : (
            <>
              {headline}
              <TrackView
                standings={standings}
                perLap={perLap}
                active={active}
                onSelect={(id) => select(id, false)}
                className="mt-4"
                label={
                  <>
                    <p className="text-2xl font-medium tracking-tight tabular-nums @max-sm:text-xl rtl:tracking-normal">
                      {final ? (
                        t.final
                      ) : (
                        <>
                          {t.lap(leader?.lap ?? 1)}
                          <span className="text-muted-foreground"> / {laps}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {fastest ? (
                        <>
                          {t.fastestLap(fastest.label)}{" "}
                          <bdi className="font-mono text-brand tabular-nums">
                            {formatTime(fastest.best ?? 0)}
                          </bdi>
                        </>
                      ) : (
                        t.firstLap(perLap)
                      )}
                    </p>
                  </>
                }
              />
            </>
          )}

          <div
            tabIndex={0}
            role="group"
            aria-label={t.standingsAria(title)}
            onKeyDown={onKeyDown}
            onBlur={() => fromKeyboard && select(null, true)}
            onPointerLeave={() => select(null, false)}
            className="mt-4 rounded-xl outline-offset-2"
          >
            <div
              aria-hidden="true"
              className={cn(
                "grid h-7 items-center gap-2.5 px-2 text-[0.6875rem] text-muted-foreground",
                compact ? COLS.standings : COLS.race,
              )}
            >
              <span>{t.columns.pos}</span>
              <span>{t.columns.model}</span>
              <span className={WIDE[layout]}>{t.columns.laps}</span>
              <span className="text-end">{t.columns.gap}</span>
              {compact && (
                <span className="hidden text-end @md:block">{t.columns.last}</span>
              )}
              <span className="text-end">{t.columns.best}</span>
            </div>
            <div
              aria-hidden="true"
              className="relative"
              style={{ height: standings.length * ROW }}
            >
              {racers.map((racer) => {
                // rankRacers maps every racer into the standings, so this
                // always finds one for real data.
                const s = standings.find((x) => x.id === racer.id);
                if (!s) {
                  return null;
                }
                return (
                  <motion.div
                    key={racer.id}
                    initial={false}
                    animate={{ y: s.rank * ROW }}
                    transition={fromKeyboard ? { duration: 0 } : spring}
                    onPointerEnter={() => select(s.id, false)}
                    className={cn(
                      "absolute inset-x-0 top-0 grid items-center gap-2.5 rounded-lg px-2 transition-colors duration-150",
                      compact ? COLS.standings : COLS.race,
                      active === s.id && "bg-tint-soft",
                    )}
                    style={{ height: ROW }}
                  >
                    <Row
                      t={t}
                      s={s}
                      laps={laps}
                      total={total}
                      perLap={perLap}
                      layout={layout}
                      fastest={fastest?.id === s.id}
                      formatTime={formatTime}
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-none sr-only">
            <table>
              <caption className="sr-only">{`${title}: ${leaderLine}`}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.table.position}</th>
                  <th scope="col">{t.table.model}</th>
                  <th scope="col">{t.table.scored}</th>
                  <th scope="col">{t.table.lap}</th>
                  <th scope="col">{t.table.gap}</th>
                  <th scope="col">{t.table.last}</th>
                  <th scope="col">{t.table.best}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s) => (
                  <tr key={s.id}>
                    <td>{s.rank + 1}</td>
                    <th scope="row">{s.name ?? s.label}</th>
                    <td>{t.of(s.scored, total)}</td>
                    <td>{s.done ? t.finished : t.of(s.lap, laps)}</td>
                    <td>{s.gap}</td>
                    <td>{s.last === null ? t.none : formatTime(s.last)}</td>
                    <td>{s.best === null ? t.none : formatTime(s.best)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && focused
              ? t.focused(
                  focused.rank + 1,
                  focused.name ?? focused.label,
                  focused.scored,
                  total,
                  focused.gap,
                )
              : leader
                ? t.status(leader.name ?? leader.label, final)
                : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

function TrackSkeleton({
  count,
  mini = false,
  className,
}: {
  count: number;
  mini?: boolean;
  className?: string;
}) {
  return (
    <div
      dir="ltr"
      className={cn("relative", mini ? "aspect-[2/1]" : "h-[13.5rem]", className)}
    >
      <Skeleton className="absolute inset-0 rounded-full" />
      <div className="absolute inset-x-[12%] inset-y-[22%] rounded-full bg-surface-inset" />
      {Array.from({ length: count }, (_, i) => {
        const angle = (2 * Math.PI * i) / Math.max(count, 1) - Math.PI / 2;
        const left = 50 + Math.cos(angle) * 43;
        const top = 50 + Math.sin(angle) * 39;
        return (
          <Skeleton
            key={i}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 rounded-full",
              mini ? "size-2" : "size-3",
            )}
            style={{ left: `${left}%`, top: `${top}%` }}
          />
        );
      })}
      {!mini && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      )}
    </div>
  );
}

function EvalRaceSkeleton({
  racers,
  total,
  perLap,
  title = "Eval race",
  subtitle,
  layout = "race",
  labels: labelOverrides,
  skeleton,
  className,
}: Omit<EvalRaceProps, "loading">) {
  const t = useLabels("eval-race", defaultLabels, labelOverrides);
  const count = skeletonCount(racers, skeleton?.count);
  const laps = Math.max(Math.ceil(total / perLap), 1);
  const compact = layout === "standings";
  const bars = (key: string) => (
    <>
      {Array.from({ length: laps }, (_, k) => (
        <Skeleton key={`${key}-${k}`} className="h-1.5 flex-1 rounded-full" />
      ))}
    </>
  );

  const headline = (
    <div className="min-w-0">
      <Skeleton className="h-3.5 w-48 max-w-full" />
      <Skeleton className="mt-1.5 h-9 w-28" />
      <Skeleton className="mt-1 h-3 w-36" />
    </div>
  );

  return (
    <Shell className={cn("max-w-xl", className)}>
      <div className={shellHeader}>
        <IconTile icon={FlagCheckered} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[0.9375rem] font-medium">{title}</h3>
          {subtitle ? (
            <p className="truncate text-[0.8125rem] text-muted-foreground">{subtitle}</p>
          ) : (
            <Skeleton className="mt-1 h-3.5 w-36" />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
      <SkeletonGroup label={t.loading}>
        <div aria-hidden="true">
          <Panel className="p-4 @max-sm:p-3">
            {compact ? (
              <div className="flex items-center justify-between gap-4">
                {headline}
                <TrackSkeleton count={count} mini className="w-[34%] max-w-44 shrink-0" />
              </div>
            ) : (
              <>
                {headline}
                <TrackSkeleton count={count} className="mt-4" />
              </>
            )}

            <div className="mt-4 rounded-xl">
              <div
                className={cn(
                  "grid h-7 items-center gap-2.5 px-2 text-[0.6875rem] text-muted-foreground",
                  compact ? COLS.standings : COLS.race,
                )}
              >
                <span>{t.columns.pos}</span>
                <span>{t.columns.model}</span>
                <span className={WIDE[layout]}>{t.columns.laps}</span>
                <span className="text-end">{t.columns.gap}</span>
                {compact && (
                  <span className="hidden text-end @md:block">{t.columns.last}</span>
                )}
                <span className="text-end">{t.columns.best}</span>
              </div>
              <div className="flex flex-col">
                {Array.from({ length: count }, (_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "grid items-center gap-2.5 rounded-lg px-2",
                      compact ? COLS.standings : COLS.race,
                    )}
                    style={{ height: ROW }}
                  >
                    <Skeleton className="h-3 w-7" />
                    <div className="min-w-0">
                      <Skeleton className="h-3.5 w-24 max-w-full" />
                      <div className={cn("mt-1 flex gap-1", NARROW[layout])}>
                        {bars(`narrow-${i}`)}
                      </div>
                    </div>
                    <div className={cn("gap-1", WIDE[layout])}>{bars(`wide-${i}`)}</div>
                    <Skeleton className="h-3 w-10 justify-self-end" />
                    {compact && (
                      <Skeleton className="hidden h-3 w-10 justify-self-end @md:block" />
                    )}
                    <Skeleton className="h-3 w-10 justify-self-end" />
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </SkeletonGroup>
    </Shell>
  );
}

function skeletonCount(racers: Array<EvalRacer> | null, override?: number) {
  return override ?? racers?.length ?? 4;
}

// Narrow cards fold the lap bars under the model name.
const COLS = {
  race: "grid-cols-[1.5rem_minmax(0,1fr)_3.5rem_3.25rem] @sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)_3.75rem_3.5rem]",
  standings:
    "grid-cols-[1.5rem_minmax(0,1fr)_3.5rem_3.25rem] @md:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,0.9fr)_3.75rem_3.5rem_3.5rem]",
};
const WIDE = { race: "hidden @sm:flex", standings: "hidden @md:flex" };
const NARROW = { race: "@sm:hidden", standings: "@md:hidden" };

function Row({
  t,
  s,
  laps,
  total,
  perLap,
  layout,
  fastest,
  formatTime,
}: {
  t: EvalRaceLabels;
  s: Standing;
  laps: number;
  total: number;
  perLap: number;
  layout: "race" | "standings";
  fastest: boolean;
  formatTime: (s: number) => string;
}) {
  const lead = s.rank === 0;
  const lapped = s.behind >= perLap;
  const time = (v: number | null, best = false, className?: string) => (
    <span
      className={cn(
        "text-end font-mono text-xs whitespace-nowrap tabular-nums",
        best && fastest ? "text-brand" : "text-muted-foreground",
        className,
      )}
    >
      <bdi>{v === null ? "–" : formatTime(v)}</bdi>
    </span>
  );
  const bars = Array.from({ length: laps }, (_, k) => {
    const size = Math.min(perLap, total - k * perLap);
    const fill = Math.min(Math.max((s.scored - k * perLap) / size, 0), 1);
    const current = fill > 0 && fill < 1;
    return (
      <span key={k} className="h-1.5 flex-1 overflow-hidden rounded-full bg-tint">
        <span
          className={cn(
            "block h-full transition-transform duration-300 ease-ui-out ltr:origin-left rtl:origin-right",
            lead
              ? current
                ? "bg-brand"
                : "bg-brand/45"
              : current
                ? "bg-foreground/60"
                : "bg-foreground/25",
          )}
          style={{ transform: `scaleX(${round(fill)})` }}
        />
      </span>
    );
  });
  return (
    <>
      <span
        className={cn(
          "font-mono text-xs tabular-nums",
          lead ? "text-brand" : "text-muted-foreground",
        )}
      >
        {t.position(s.rank + 1)}
      </span>
      <span className="min-w-0">
        <span
          className={cn(
            "block truncate text-[0.8125rem]",
            lapped ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {s.label}
        </span>
        <span className={cn("mt-1 flex gap-1", NARROW[layout])}>{bars}</span>
      </span>
      <span className={cn("gap-1", WIDE[layout])}>{bars}</span>
      <span
        className={cn(
          "truncate text-end font-mono text-xs tabular-nums",
          lead ? "text-brand" : "text-foreground",
        )}
      >
        <bdi>{s.gap}</bdi>
      </span>
      {layout === "standings" && time(s.last, false, "hidden @md:block")}
      {time(s.best, true)}
    </>
  );
}

function TrackView({
  standings,
  perLap,
  active,
  mini = false,
  label,
  onSelect,
  className,
}: {
  standings: Array<Standing>;
  perLap: number;
  active: string | null;
  mini?: boolean;
  label?: React.ReactNode;
  onSelect?: (id: string | null) => void;
  className?: string;
}) {
  const id = useId();
  const [ref, width, measured] = useWidth();
  const marker = mini ? 4.5 : width < 360 ? 9 : 10;
  const lane = mini ? 9 : width < 360 ? 20 : 24;
  const pad = Math.max(marker, lane / 2) + 2;
  const height = Math.round(
    mini ? width * 0.5 : Math.min(Math.max(width * 0.4, 150), 216),
  );
  const track = stadium(width, height, pad);
  const inner = track.r - lane / 2 - 4;

  // Finished racers queue up past the line in finishing order.
  const spacing = ((marker * 2 + 3) / track.perimeter) * perLap;
  const finished = standings.filter((s) => s.done).length;

  const ticks = mini
    ? []
    : Array.from({ length: 19 }, (_, k) => {
        const f = (k + 1) / 20;
        const long = (k + 1) % 5 === 0;
        const [x1, y1] = track.at(f, inner + 2);
        const [x2, y2] = track.at(f, inner + 2 - (long ? 6 : 3));
        return { k, long, x1, y1, x2, y2 };
      });

  const [lx, ly] = track.at(0);
  const sq = lane / 4;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <svg
        key={measured ? "measured" : "guess"}
        visibility={measured ? undefined : "hidden"}
        aria-hidden="true"
        width={width}
        height={height}
        className="block overflow-visible"
      >
        {!mini && (
          <defs>
            <pattern
              id={`${id}-grain`}
              width={8}
              height={8}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={4} cy={4} r={0.75} className="fill-foreground/[0.12]" />
            </pattern>
          </defs>
        )}
        {!mini && inner > 0 && <path d={track.path(inner)} fill={`url(#${id}-grain)`} />}
        <path
          d={track.path()}
          fill="none"
          strokeWidth={lane}
          className="stroke-foreground/[0.06]"
        />
        {!mini && (
          <path
            d={track.path()}
            fill="none"
            strokeDasharray="2 6"
            className="stroke-foreground/15"
          />
        )}
        {ticks.map((t) => (
          <line
            key={t.k}
            x1={round(t.x1)}
            y1={round(t.y1)}
            x2={round(t.x2)}
            y2={round(t.y2)}
            className={t.long ? "stroke-foreground/25" : "stroke-foreground/[0.12]"}
          />
        ))}

        {/* Start / finish: a two-column checker across the lane. */}
        <g>
          {Array.from({ length: 8 }, (_, k) => {
            const col = k % 2;
            const row = Math.floor(k / 2);
            if ((row + col) % 2) {
              return null;
            }
            return (
              <rect
                key={k}
                x={round(lx - sq + col * sq)}
                y={round(ly - lane / 2 + row * sq)}
                width={round(sq)}
                height={round(sq)}
                className="fill-foreground/70"
              />
            );
          })}
        </g>

        {/* Two passes, so streaks never paint over another marker. */}
        {(["trail", "disc"] as const).flatMap((part) =>
          [...standings]
            .reverse()
            .map((s) => (
              <Marker
                key={`${part}-${s.id}`}
                part={part}
                track={track}
                laps={
                  s.scored / perLap +
                  (s.done ? ((finished - s.rank) * spacing) / perLap : 0)
                }
                rank={s.rank}
                lead={s.rank === 0}
                lapped={s.behind >= perLap}
                dim={active !== null && active !== s.id}
                mini={mini}
                r={marker}
                lane={lane}
                onPointerEnter={onSelect && (() => onSelect(s.id))}
                onPointerLeave={onSelect && (() => onSelect(null))}
              />
            )),
        )}
      </svg>
      {label && measured && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center text-center"
          style={{ height }}
        >
          {label}
        </div>
      )}
    </div>
  );
}

function Marker({
  part,
  track,
  laps,
  rank,
  lead,
  lapped,
  dim,
  mini,
  r,
  lane,
  onPointerEnter,
  onPointerLeave,
}: {
  part: "trail" | "disc";
  track: Track;
  laps: number;
  rank: number;
  lead: boolean;
  lapped: boolean;
  dim: boolean;
  mini: boolean;
  r: number;
  lane: number;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}) {
  const reduce = useReducedMotion();
  // Scores land in steps; a critically damped spring turns them into a glide.
  const pos = useSpring(laps, { stiffness: 70, damping: 18, restDelta: 0.0002 });
  useEffect(() => {
    if (reduce) {
      pos.jump(laps);
    } else {
      pos.set(laps);
    }
  }, [laps, pos, reduce]);

  const velocity = useVelocity(pos);
  // Each new score kicks the spring, so raw velocity pulses every update; a
  // slow, overdamped spring turns it into a steady speed for the streak.
  const speed = useSpring(velocity, { stiffness: 24, damping: 14, restDelta: 0.0001 });
  const x = useTransform(pos, (v) => round(track.at(v)[0]));
  const y = useTransform(pos, (v) => round(track.at(v)[1]));
  // A streak behind each marker, as long as it is fast.
  const tail = useTransform(speed, (v) => Math.min(Math.max(v * 0.22, 0), 0.08));
  const dash = useTransform(tail, (t) => `${t.toFixed(4)} ${(1 - t).toFixed(4)}`);
  const offset = useTransform(() => -(pos.get() - tail.get()));
  // Fades with its length instead of popping off at rest.
  const streak = useTransform(tail, (t) => Math.min(t / 0.02, 1));

  if (part === "trail") {
    if (mini || reduce) {
      return null;
    }
    return (
      <motion.path
        d={track.path()}
        pathLength={1}
        fill="none"
        strokeWidth={lane * 0.3}
        strokeLinecap="round"
        className={cn(
          "transition-[stroke] duration-200",
          dim
            ? "stroke-foreground/[0.06]"
            : lead
              ? "stroke-brand/50"
              : "stroke-foreground/15",
        )}
        style={{ strokeDasharray: dash, strokeDashoffset: offset, opacity: streak }}
      />
    );
  }

  return (
    <g onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      <motion.g style={{ x, y }}>
        <circle
          r={r}
          className={cn(
            "transition-[fill] duration-200",
            // Dimmed markers stay opaque so the track never shows through.
            dim
              ? "fill-surface-raised"
              : lead
                ? "fill-brand"
                : lapped
                  ? "fill-muted-foreground"
                  : "fill-foreground",
          )}
        />
        {!mini && (
          <text
            style={{ fontSize: r > 9 ? 11 : 10, textAnchor: "middle" }}
            dy="0.35em"

            className={cn(
              "font-mono font-medium",
              dim ? "fill-muted-foreground" : lead ? "fill-white" : "fill-surface-inset",
            )}
          >
            {rank + 1}
          </text>
        )}
      </motion.g>
    </g>
  );
}
