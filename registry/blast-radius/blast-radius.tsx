// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Graph } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { round } from "@/lib/component-utils";
import { EASE_OUT, enter, exit, instant } from "@/lib/motion-tokens";
import { legendRow } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type BlastNode = {
  id: string;
  label: string;
  /** Id of the node this one is reached through. Leave out to attach it to the centre. */
  parent?: string;
  /** Key into `kinds`: database, bucket, service, key, person… */
  kind: string;
  /** In the blast radius: drawn with a negative ring, its path turns negative. */
  affected?: boolean;
  /** Reached indirectly: its edge and ring are dashed. */
  indirect?: boolean;
  /** Shown under the name in the tooltip, e.g. "Read by the new key". */
  note?: string;
};

export type BlastKind = { label: string; color: string };

export type BlastRadiusSkeletonOptions = {
  /** Number of node placeholders before the real cardinality is known. */
  count?: number;
};

export type BlastRadiusProps = {
  /** The entity everything is measured from: a key, an agent, a person. Pass null while loading. */
  center: { label: string; initials?: string; icon?: Icon } | null;
  /** Pass null while the reachable nodes are loading. */
  nodes: Array<BlastNode> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: BlastRadiusSkeletonOptions;
  /** Legend and colours per kind. Missing kinds get the categorical palette. */
  kinds?: Record<string, BlastKind>;
  title: string;
  subtitle?: string;
  /** Right side of the header: a status pill or a count. */
  aside?: React.ReactNode;
  onSelect?: (node: BlastNode) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<BlastRadiusLabels>;
  className?: string;
};

export type BlastRadiusLabels = {
  /** Screen-reader announcement while the graph is loading. */
  loading: string;
  /** Ring label and tooltip distance, e.g. "2 hops". */
  hops: (depth: number) => string;
  /** Tooltip flag and legend entry. */
  affected: string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
  /** Screen-reader summary. */
  summary: (title: string, affected: number, total: number, center: string) => string;
  /** Screen-reader reading of one node. */
  reading: (
    node: { label: string; kind: string; hops: string; note?: string },
    flags: { affected: boolean; indirect: boolean },
  ) => string;
};

const defaultLabels: BlastRadiusLabels = {
  loading: "Loading blast radius",
  hops: (depth) => `${depth} ${depth === 1 ? "hop" : "hops"}`,
  affected: "Affected",
  instructions: (title) => `${title}. Use arrow keys to read each node.`,
  summary: (title, affected, total, center) =>
    `${title}: ${affected} of ${total} reachable from ${center} affected`,
  reading: (node, flags) =>
    `${node.label}, ${node.kind}, ${node.hops}${flags.affected ? ", affected" : ""}${flags.indirect ? ", indirect" : ""}${node.note ? `. ${node.note}` : ""}`,
};

type Placed = BlastNode & {
  x: number;
  y: number;
  depth: number;
  /** Parent position, or the centre for the first hop. */
  px: number;
  py: number;
  /** Ids from this node back to the centre. */
  path: Array<string>;
  /** Affected, or leads to something affected. */
  reach: boolean;
};

const SIZE = 320;
const C = SIZE / 2;
const OUTER = 132;
const CENTER_R = 22;
// Share of a parent's sector its children fan across, so neighbouring fans never touch.
const SPREAD = 0.72;
const palette = ["var(--brand)", "#1a9e8c", "#bf5af2", "#b8862b", "#5e5ce6", "#30b0c7"];

const polar = (turn: number, r: number) => {
  const a = turn * 2 * Math.PI - Math.PI / 2;
  // Rounded so server and client trig agree and hydration matches.
  return [round(C + r * Math.cos(a)), round(C + r * Math.sin(a))] as const;
};

const nodeR = (depth: number) => (depth === 1 ? 9 : 6.5);

/**
 * Lays nodes out from data alone: the first hop evenly by angle, every later
 * hop fanned around its parent inside the parent's sector. Returns nodes in
 * clockwise depth-first order, which is also the keyboard order.
 */
function layout(nodes: Array<BlastNode>) {
  const ids = new Set(nodes.map((n) => n.id));
  const children = new Map<string, Array<BlastNode>>();
  for (const node of nodes) {
    const parent = node.parent && ids.has(node.parent) ? node.parent : "";
    children.set(parent, [...(children.get(parent) ?? []), node]);
  }

  type RawEntry = {
    node: BlastNode;
    turn: number;
    depth: number;
    path: Array<string>;
    /** Entry this one is reached through; null exactly when depth is 1. */
    parent: RawEntry | null;
  };
  const raw: Array<RawEntry> = [];
  const seen = new Set<string>();
  const walk = (
    parent: string,
    turn: number,
    span: number,
    depth: number,
    path: Array<string>,
    parentEntry: RawEntry | null,
  ) => {
    const kids = (children.get(parent) ?? []).filter((k) => !seen.has(k.id));
    kids.forEach((kid, j) => {
      seen.add(kid.id);
      const share = depth === 0 ? span : span * SPREAD;
      const t =
        depth === 0 ? j / kids.length : turn + share * ((j + 0.5) / kids.length - 0.5);
      const kidPath = [kid.id, ...path];
      const entry: RawEntry = {
        node: kid,
        turn: t,
        depth: depth + 1,
        path: kidPath,
        parent: parentEntry,
      };
      raw.push(entry);
      walk(kid.id, t, share / kids.length, depth + 1, kidPath, entry);
    });
  };
  walk("", 0, 1, 0, [], null);

  const maxDepth = Math.max(1, ...raw.map((r) => r.depth));
  const radius = (depth: number) => round((OUTER * depth) / maxDepth);

  // A node is on an affected path when it, or anything reached through it, is affected.
  const reach = new Set<string>();
  for (const r of raw) {
    if (r.node.affected) {
      r.path.forEach((id) => reach.add(id));
    }
  }

  const placed: Array<Placed> = raw.map((r) => {
    // Positions are pure in turn and depth, so the parent's coordinates are
    // recomputed through the entry chain instead of an unchecked map lookup.
    const [x, y] = polar(r.turn, radius(r.depth));
    const [px, py] = r.parent
      ? polar(r.parent.turn, radius(r.parent.depth))
      : ([C, C] as const);
    return {
      ...r.node,
      x,
      y,
      px,
      py,
      depth: r.depth,
      path: r.path,
      reach: reach.has(r.node.id),
    };
  });

  // Ring labels sit on the sector boundary nearest 9 o'clock, where no edge runs.
  const first = children.get("")?.length ?? 0;
  const gap = first
    ? Array.from({ length: first }, (_, i) => (i + 0.5) / first).reduce((best, t) =>
        Math.abs(t - 0.75) < Math.abs(best - 0.75) ? t : best,
      )
    : 0.75;

  return { placed, maxDepth, radius, gap };
}

/**
 * What one entity can reach, drawn as rings of hops around it. An affected
 * set — what a leaked key or a risky tool call can touch — is traced in red
 * back to the centre, so the size of the blast is visible at a glance.
 */
export function BlastRadius({
  center,
  nodes,
  loading = false,
  skeleton,
  ...props
}: BlastRadiusProps) {
  const scaffoldLabels = useLabels("blast-radius", defaultLabels, props.labels);
  if (loading || center === null || nodes === null) {
    if (center !== null && nodes !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <BlastRadiusLoaded {...props} center={center} nodes={nodes} />
        </SkeletonScaffold>
      );
    }
    return (
      <BlastRadiusSkeleton {...props} center={center} nodes={nodes} skeleton={skeleton} />
    );
  }
  return <BlastRadiusLoaded {...props} center={center} nodes={nodes} />;
}

function BlastRadiusLoaded({
  center,
  nodes,
  kinds = {},
  title,
  subtitle,
  aside,
  onSelect,
  labels: labelOverrides,
  className,
}: Omit<BlastRadiusProps, "center" | "nodes" | "loading" | "skeleton"> & {
  center: NonNullable<BlastRadiusProps["center"]>;
  nodes: Array<BlastNode>;
}) {
  const labels = useLabels("blast-radius", defaultLabels, labelOverrides);
  const hops = labels.hops;
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const { placed, maxDepth, radius, gap } = layout(nodes);
  const n = placed.length;
  const affected = placed.filter((p) => p.affected).length;

  const used = [...new Set(placed.map((p) => p.kind))];
  const kindOf = (kind: string): BlastKind =>
    kinds[kind] ?? {
      label: kind.charAt(0).toUpperCase() + kind.slice(1),
      color: palette[used.indexOf(kind) % palette.length],
    };
  const legend = [
    ...Object.keys(kinds).filter((k) => used.includes(k)),
    ...used.filter((k) => !(k in kinds)),
  ];

  const current = active === null ? undefined : placed[active];
  const onPath = new Set(current?.path ?? []);

  const select = (index: number | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(index);
    if (index !== null) {
      onSelect?.(placed[index]);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!n) {
      return;
    }
    const keys = new Map([
      ["ArrowRight", (active ?? -1) + 1],
      ["ArrowDown", (active ?? -1) + 1],
      ["ArrowLeft", (active ?? n) - 1],
      ["ArrowUp", (active ?? n) - 1],
      ["Home", 0],
      ["End", n - 1],
    ]);
    if (event.key === "Escape") {
      return select(null, true);
    }
    const target = keys.get(event.key);
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    select((target + n) % n, true);
  };

  // Ring by ring, then clockwise within a ring.
  const delay = (p: Placed, i: number) =>
    reduce ? 0 : (p.depth - 1) * 0.12 + Math.min(i * 0.012, 0.12);
  const fade = cn("transition-opacity duration-150", fromKeyboard && "duration-0");

  const tipLeft = current ? current.x < C : true;
  const tipTop = current ? current.y < C : true;
  const pct = (v: number) => `${round((v / SIZE) * 100)}%`;

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-md", className)}>
        <ShellHeader icon={Graph} title={title} subtitle={subtitle} aside={aside} />
        <Panel className="p-4">
          <div
            tabIndex={0}
            role="group"
            aria-label={labels.instructions(title)}
            onKeyDown={onKeyDown}
            onBlur={() => fromKeyboard && setActive(null)}
            className="relative mx-auto w-full max-w-80 rounded-full outline-offset-4"
          >
            {/* Laid out clockwise in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              role="img"
              aria-label={labels.summary(title, affected, n, center.label)}
              className="block w-full overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              {Array.from({ length: maxDepth }, (_, d) => {
                const r = radius(d + 1);
                const [tx, ty] = polar(gap, r);
                return (
                  <motion.g
                    key={d}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.3,
                      ease: EASE_OUT,
                      delay: reduce ? 0 : d * 0.12,
                    }}
                  >
                    <circle
                      cx={C}
                      cy={C}
                      r={r}
                      fill="none"
                      strokeDasharray="2 4"
                      className="stroke-foreground/15"
                    />
                    <text
                      x={tx}
                      y={ty}
                      dy="0.32em"
                      style={{ fontSize: 11, textAnchor: "middle" }}

                      strokeWidth={5}
                      paintOrder="stroke"
                      className="fill-muted-foreground stroke-surface-inset"
                    >
                      {hops(d + 1)}
                    </text>
                  </motion.g>
                );
              })}

              {placed.map((p, i) => {
                const lit = onPath.has(p.id);
                return (
                  <motion.g
                    key={`edge-${p.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, ease: EASE_OUT, delay: delay(p, i) }}
                  >
                    <line
                      x1={p.px}
                      y1={p.py}
                      x2={p.x}
                      y2={p.y}
                      strokeWidth={p.reach ? (p.depth === 1 ? 1.75 : 1.25) : 1}
                      strokeDasharray={p.indirect ? "3 3" : undefined}
                      className={cn(
                        fade,
                        "[transition-property:opacity,stroke]",
                        p.reach
                          ? "stroke-negative"
                          : lit
                            ? "stroke-foreground/60"
                            : "stroke-foreground/15",
                        current && !lit && "opacity-25",
                      )}
                    />
                  </motion.g>
                );
              })}

              <motion.g
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              >
                {affected > 0 && (
                  <circle
                    cx={C}
                    cy={C}
                    r={CENTER_R + 4}
                    fill="none"
                    strokeWidth={1.75}
                    className="stroke-negative"
                  />
                )}
                <circle cx={C} cy={C} r={CENTER_R} className="fill-brand" />
                {center.icon ? (
                  <center.icon
                    weight="fill"
                    x={C - 9}
                    y={C - 9}
                    width={18}
                    height={18}
                    className="text-brand-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <text
                    x={C}
                    y={C}
                    dy="0.35em"
                    style={{ fontSize: 13, textAnchor: "middle" }}

                    fontWeight={500}
                    className="fill-brand-foreground"
                  >
                    {center.initials ?? center.label.slice(0, 2).toUpperCase()}
                  </text>
                )}
              </motion.g>

              {placed.map((p, i) => {
                const r = nodeR(p.depth);
                const dim = current ? !onPath.has(p.id) : affected > 0 && !p.reach;
                return (
                  <motion.g
                    key={p.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: EASE_OUT, delay: delay(p, i) }}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  >
                    <g
                      className={cn(fade, dim && (current ? "opacity-25" : "opacity-60"))}
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={r + 3.5}
                        fill="none"
                        strokeWidth={1.5}
                        strokeDasharray={p.indirect ? "2 2" : undefined}
                        className={cn(
                          "stroke-negative transition-opacity duration-300",
                          !p.affected && "opacity-0",
                        )}
                      />
                      {active === i && !p.affected && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={r + 3.5}
                          fill="none"
                          strokeWidth={1.5}
                          className="stroke-foreground/40"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={r}
                        style={{ fill: kindOf(p.kind).color }}
                      />
                    </g>
                  </motion.g>
                );
              })}

              {placed.map((p, i) => (
                <circle
                  key={`hit-${p.id}`}
                  cx={p.x}
                  cy={p.y}
                  r={14}
                  fill="transparent"
                  onPointerEnter={() => select(i, false)}
                />
              ))}
            </svg>

            <AnimatePresence>
              {current && (
                <motion.div
                  key={current.id}
                  initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: fromKeyboard ? instant : enter,
                  }}
                  exit={{ opacity: 0, transition: fromKeyboard ? instant : exit }}
                  className="pointer-events-none absolute z-10 w-max rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  style={{
                    // Opens away from the centre's far side so it stays inside the card.
                    [tipLeft ? "left" : "right"]: tipLeft
                      ? `calc(${pct(current.x)} + 12px)`
                      : `calc(${pct(SIZE - current.x)} + 12px)`,
                    [tipTop ? "top" : "bottom"]: tipTop
                      ? `calc(${pct(current.y)} + 4px)`
                      : `calc(${pct(SIZE - current.y)} + 4px)`,
                    maxWidth: `min(13rem, calc(${pct(tipLeft ? SIZE - current.x : current.x)} - 12px))`,
                    transformOrigin: `${tipTop ? "top" : "bottom"} ${tipLeft ? "left" : "right"}`,
                  }}
                >
                  <p className="font-mono font-medium break-words text-foreground">
                    {current.label}
                  </p>
                  {current.note && (
                    <p className="mt-0.5 text-muted-foreground">{current.note}</p>
                  )}
                  <p className="mt-0.5 text-muted-foreground">
                    {kindOf(current.kind).label} · {hops(current.depth)}
                    {current.affected && (
                      <span className="text-negative"> · {labels.affected}</span>
                    )}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className={cn(legendRow, "justify-center")}>
            {legend.map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: kindOf(k).color }}
                />
                {kindOf(k).label}
              </span>
            ))}
            {affected > 0 && (
              <span className="flex items-center gap-1.5">
                <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5">
                  <circle
                    cx={5}
                    cy={5}
                    r={4}
                    fill="none"
                    strokeWidth={1.5}
                    className="stroke-negative"
                  />
                </svg>
                {labels.affected}
              </span>
            )}
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && current
              ? labels.reading(
                  {
                    label: current.label,
                    kind: kindOf(current.kind).label,
                    hops: hops(current.depth),
                    note: current.note,
                  },
                  { affected: !!current.affected, indirect: !!current.indirect },
                )
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

function BlastRadiusSkeleton({
  nodes,
  kinds = {},
  title,
  subtitle,
  aside,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<BlastRadiusProps, "loading">) {
  const labels = useLabels("blast-radius", defaultLabels, labelOverrides);
  const count = Math.max(0, skeleton?.count ?? nodes?.length ?? 10);
  const innerCount = Math.ceil(count / 2);
  const outerCount = count - innerCount;
  const inner = Array.from({ length: innerCount }, (_, i) => {
    const [x, y] = polar(i / Math.max(innerCount, 1), 68);
    return { x, y };
  });
  const outer = Array.from({ length: outerCount }, (_, i) => {
    const [x, y] = polar((i + 0.5) / Math.max(outerCount, 1), 122);
    const anchor = inner[i % Math.max(inner.length, 1)];
    return { x, y, anchor };
  });
  const legendCount = nodes
    ? new Set(nodes.map((node) => node.kind)).size
    : Math.min(Object.keys(kinds).length || 4, 5);

  return (
    <Shell className={cn("max-w-md", className)}>
      <ShellHeader
        icon={Graph}
        title={title}
        subtitle={subtitle}
        aside={aside ? <Skeleton className="h-6 w-20 rounded-full" /> : undefined}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4">
          <div className="relative mx-auto w-full max-w-80">
            <div className="relative aspect-square">
              <svg
                direction="ltr"
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                aria-hidden="true"
                className="block size-full animate-pulse text-foreground/15 motion-reduce:animate-none"
              >
                {[68, 122].map((r) => (
                  <circle
                    key={r}
                    cx={C}
                    cy={C}
                    r={r}
                    fill="none"
                    strokeDasharray="2 4"
                    stroke="currentColor"
                    className="opacity-70"
                  />
                ))}
                {inner.map((p) => (
                  <line
                    key={`inner-${p.x}-${p.y}`}
                    x1={C}
                    y1={C}
                    x2={p.x}
                    y2={p.y}
                    stroke="currentColor"
                    strokeWidth={1.25}
                  />
                ))}
                {outer.map((p) => (
                  <line
                    key={`outer-${p.x}-${p.y}`}
                    x1={p.anchor?.x ?? C}
                    y1={p.anchor?.y ?? C}
                    x2={p.x}
                    y2={p.y}
                    stroke="currentColor"
                    strokeWidth={1}
                  />
                ))}
                {[...inner, ...outer].map((p) => (
                  <circle
                    key={`${p.x}:${p.y}`}
                    cx={p.x}
                    cy={p.y}
                    r={7}
                    fill="currentColor"
                  />
                ))}
              </svg>
              <Skeleton className="absolute top-1/2 left-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full" />
            </div>
          </div>

          <div className={cn(legendRow, "justify-center gap-y-2")}>
            {Array.from({ length: legendCount }, (_, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <Skeleton className="size-2 rounded-full" />
                <Skeleton className="h-3 w-14" />
              </span>
            ))}
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
