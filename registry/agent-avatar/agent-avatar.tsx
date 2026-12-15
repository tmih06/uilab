// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import WinkfoldAvatar from "@winkfold/avatars";
import type { AvatarProps as WinkfoldAvatarProps } from "@winkfold/avatars";
import { createContext, useContext } from "react";
import { useLabels } from "@/components/ui/i18n";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { cn } from "@/lib/utils";

export {
  ALL_AVATARS,
  PALETTES,
  buildAvatarStylesheet,
  hashSeed,
  renderAvatarDataUri,
  renderAvatarSvg,
  resolveAvatar,
} from "@winkfold/avatars";
export type {
  AvatarId,
  AvatarMotion,
  AvatarPack,
  AvatarSeason,
  AvatarShape,
  AvatarVariant,
  PaletteName,
  ProfileReaction,
} from "@winkfold/avatars";

export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarStatus = "online" | "away" | "busy" | "working";

type WinkfoldPassthrough = Omit<WinkfoldAvatarProps, "name" | "size" | "shape">;

export type AvatarProps = WinkfoldPassthrough & {
  name: string;
  /** uilab sizes (`xs`–`lg`) or any Winkfold pixel/CSS size. */
  size?: AvatarSize | (string & {}) | number;
  shape?: WinkfoldAvatarProps["shape"];
  /** `agent` is a squircle, `person` a circle; an explicit `shape` wins. */
  kind?: "agent" | "person";
  status?: AvatarStatus;
  /** Your own UI strings, for translating. */
  labels?: Partial<AvatarLabels>;
  className?: string;
};

export type AvatarLabels = {
  status: Record<AvatarStatus, string>;
  /** Accessible name with a status badge. */
  withStatus: (name: string, status: string) => string;
  /** AvatarGroup's accessible name. */
  participants: (count: number) => string;
  /** The "+N" chip's accessible name. */
  more: (count: number, names: string) => string;
  /** Joins the hidden names for the "+N" tooltip. */
  list: (names: Array<string>) => string;
};

const defaultLabels: AvatarLabels = {
  status: { online: "online", away: "away", busy: "busy", working: "working" },
  withStatus: (name, status) => `${name}, ${status}`,
  participants: (count) => `${count} participants`,
  more: (count, names) => `and ${count} more: ${names}`,
  list: (names) => names.join(", "),
};

// AvatarGroup hands its labels to the avatars inside it.
const LabelsContext = createContext<Partial<AvatarLabels> | undefined>(undefined);

// Kept for callers that use the same deterministic identity colour elsewhere.
const tints = [
  "#0a84ff",
  "#5e5ce6",
  "#bf5af2",
  "#1a9e8c",
  "#30c05a",
  "#ff9f0a",
  "#ff375f",
];

const sizePixels: Record<AvatarSize, number> = { xs: 20, sm: 28, md: 36, lg: 48 };
const textSizes: Record<AvatarSize, string> = {
  xs: "text-[0.5625rem]",
  sm: "text-[0.6875rem]",
  md: "text-[0.8125rem]",
  lg: "text-base",
};

const statusColors: Record<Exclude<AvatarStatus, "working">, string> = {
  online: "bg-positive",
  away: "bg-warning",
  busy: "bg-negative",
};

function isAvatarSize(size: string): size is AvatarSize {
  return size in sizePixels;
}

function resolveSize(size: AvatarProps["size"] = "md") {
  return typeof size === "string" && isAvatarSize(size) ? sizePixels[size] : size;
}

function sizeInPixels(size: AvatarProps["size"] = "md") {
  const resolved = resolveSize(size);
  if (typeof resolved === "number") {
    return resolved;
  }
  const parsed = Number.parseFloat(resolved);
  return Number.isFinite(parsed) ? parsed : sizePixels.md;
}

function frameShape(
  shape: AvatarProps["shape"],
  kind: AvatarProps["kind"],
  square: AvatarProps["square"],
) {
  const resolved =
    shape ??
    (square === true ? "square" : square === false ? "circle" : undefined) ??
    (kind === "agent" ? "squircle" : "circle");
  if (resolved === "square") {
    return "rounded-none";
  }
  if (resolved === "squircle") {
    return "rounded-[30%]";
  }
  return "rounded-full";
}

function pressGroupAvatar(frame: HTMLSpanElement) {
  frame
    .querySelector("svg[data-wf-id],img[data-wf-image]")
    ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

export function initials(name: string) {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

export function tintFor(name: string) {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return tints[Math.abs(hash) % tints.length];
}

/** Winkfold's deterministic SVG avatar, with uilab presence and sizing conveniences. */
export function Avatar({
  name,
  size = "md",
  kind = "person",
  shape,
  square,
  status,
  labels: labelOverrides,
  className,
  title = true,
  alt,
  "aria-label": ariaLabel,
  ...props
}: AvatarProps) {
  const group = useContext(LabelsContext);
  const labels = useLabels("agent-avatar", defaultLabels, {
    ...group,
    ...labelOverrides,
  });
  const resolvedSize = resolveSize(size);
  const pixels = sizeInPixels(size);
  const badge = Math.max(8, Math.round(pixels * 0.28));
  const titleName = typeof title === "string" && title.trim() ? title.trim() : name;
  const accessibleName = status
    ? labels.withStatus(titleName, labels.status[status])
    : titleName;

  return (
    <span className={cn("relative inline-flex shrink-0 leading-none", className)}>
      <WinkfoldAvatar
        name={name}
        size={resolvedSize}
        shape={
          shape ??
          (square === undefined ? (kind === "agent" ? "squircle" : "circle") : undefined)
        }
        square={square}
        title={title}
        alt={alt ?? (status ? accessibleName : undefined)}
        aria-label={ariaLabel ?? (status ? accessibleName : undefined)}
        {...props}
      />
      {status && (
        // The badge sits in a ring of the page background, so it reads on any surface.
        <span
          aria-hidden="true"
          className="absolute -end-0.5 -bottom-0.5 flex items-center justify-center rounded-full bg-[var(--avatar-gap,var(--background))] p-[2px]"
        >
          {status === "working" ? (
            <span
              className="block animate-spin rounded-full bg-[conic-gradient(var(--brand)_0_70%,transparent_70%)] motion-reduce:animate-none"
              style={{
                width: badge,
                height: badge,
                mask: "radial-gradient(circle, transparent 38%, #000 40%)",
                WebkitMask: "radial-gradient(circle, transparent 38%, #000 40%)",
              }}
            />
          ) : (
            <span
              className={cn("block rounded-full", statusColors[status])}
              style={{ width: badge, height: badge }}
            />
          )}
        </span>
      )}
    </span>
  );
}

type SharedGroupSettings = Pick<
  AvatarProps,
  | "variant"
  | "colors"
  | "shape"
  | "square"
  | "season"
  | "motion"
  | "interactive"
  | "reaction"
  | "background"
  | "embedStyles"
  | "nonce"
>;

export type AvatarGroupProps = SharedGroupSettings & {
  people: Array<Omit<AvatarProps, "size" | "className">>;
  size?: AvatarProps["size"];
  /** Avatars shown before collapsing the rest into "+N". */
  max?: number;
  /** Pixel overlap between neighbouring avatars. Defaults to about a fifth of size. */
  overlap?: number;
  /** Ring separating overlapping avatars. Defaults to --avatar-gap or the page background. */
  ringColor?: string;
  ringWidth?: number;
  /** Your own UI strings, for translating; passed on to each avatar. */
  labels?: Partial<AvatarLabels>;
  className?: string;
};

/**
 * Overlapping Winkfold avatars. Each one sits in a ring of the surrounding
 * background (set `--avatar-gap` to match a surface), so no outline is needed.
 */
export function AvatarGroup({
  people,
  size = "sm",
  max = 4,
  overlap,
  ringColor = "var(--avatar-gap,var(--background))",
  ringWidth = 2,
  labels: labelOverrides,
  className,
  variant,
  colors,
  shape,
  square,
  season,
  motion,
  interactive,
  reaction,
  background,
  embedStyles,
  nonce,
}: AvatarGroupProps) {
  const labels = useLabels("agent-avatar", defaultLabels, labelOverrides);
  const shown = people.slice(0, max);
  const rest = people.slice(max);
  const resolvedSize = resolveSize(size);
  const pixels = sizeInPixels(size);
  const overlapPx = overlap ?? Math.max(4, Math.round(pixels * 0.22));
  const shared = {
    variant,
    colors,
    shape,
    square,
    season,
    motion,
    interactive,
    reaction,
    background,
    embedStyles,
    nonce,
  };
  const tokenText =
    typeof size === "string" && isAvatarSize(size) ? textSizes[size] : "text-xs";

  return (
    <LabelsContext.Provider value={labelOverrides}>
      <div
        role="group"
        aria-label={labels.participants(people.length)}
        className={cn("flex", className)}
      >
        {shown.map((person, i) => {
          const memberInteractive = person.interactive ?? interactive ?? false;
          const memberLabel =
            typeof person["aria-label"] === "string"
              ? person["aria-label"]
              : person.status
                ? labels.withStatus(person.name, labels.status[person.status])
                : person.name;
          return (
            <Tooltip
              key={`${person.name}-${person.avatar ?? "auto"}-${i}`}
              content={person.name}
              side="bottom"
            >
              <span
                tabIndex={0}
                role={memberInteractive ? "button" : undefined}
                aria-label={memberLabel}
                className={cn(
                  "relative outline-offset-0",
                  frameShape(person.shape ?? shape, person.kind, person.square ?? square),
                )}
                style={{
                  background: ringColor,
                  padding: ringWidth,
                  marginInlineStart: i > 0 ? -overlapPx : 0,
                }}
                onClick={(event) => {
                  if (memberInteractive && event.target === event.currentTarget) {
                    pressGroupAvatar(event.currentTarget);
                  }
                }}
                onKeyDown={(event) => {
                  if (!memberInteractive || event.target !== event.currentTarget) {
                    return;
                  }
                  if (event.key === "Enter") {
                    event.preventDefault();
                    pressGroupAvatar(event.currentTarget);
                  }
                  if (event.key === " ") {
                    event.preventDefault();
                  }
                }}
                onKeyUp={(event) => {
                  if (
                    memberInteractive &&
                    event.target === event.currentTarget &&
                    event.key === " "
                  ) {
                    event.preventDefault();
                    pressGroupAvatar(event.currentTarget);
                  }
                }}
              >
                <Avatar
                  {...shared}
                  {...person}
                  title={false}
                  role={memberInteractive ? "presentation" : undefined}
                  aria-hidden="true"
                  tabIndex={memberInteractive ? -1 : undefined}
                  imgProps={{
                    ...person.imgProps,
                    role: memberInteractive ? "presentation" : undefined,
                    "aria-hidden": true,
                    tabIndex: memberInteractive ? -1 : undefined,
                  }}
                  size={resolvedSize}
                />
              </span>
            </Tooltip>
          );
        })}
        {rest.length > 0 && (
          <Tooltip content={labels.list(rest.map((p) => p.name))} side="bottom">
            <span
              tabIndex={0}
              aria-label={labels.more(rest.length, labels.list(rest.map((p) => p.name)))}
              className="relative rounded-full"
              style={{
                background: ringColor,
                padding: ringWidth,
                marginInlineStart: -overlapPx,
              }}
            >
              <span
                dir="ltr"
                className={cn(
                  "flex items-center justify-center rounded-full bg-tint font-medium text-muted-foreground tabular-nums",
                  tokenText,
                )}
                style={{ width: resolvedSize, height: resolvedSize }}
              >
                +{rest.length}
              </span>
            </span>
          </Tooltip>
        )}
      </div>
    </LabelsContext.Provider>
  );
}
