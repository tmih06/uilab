// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
/**
 * The class recipes every component is built from. A look is changed here, once,
 * not in each component. Motion's JavaScript values live in motion-tokens.
 */

/** Colour, press and fade changes on anything that responds to input. */
export const transition =
  "transition-[background-color,color,scale,opacity] duration-150 ease-ui-out";
export const press = "active:scale-[0.97]";
export const disabled = "disabled:pointer-events-none disabled:opacity-40";

/** How a frame arrives: a fade and a short rise, a fade alone under reduced motion. */
export const entrance =
  "transition-[opacity,translate] duration-200 ease-ui-out starting:translate-y-1.5 starting:opacity-0 motion-reduce:starting:translate-y-0";

/** Corner by role. */
export const radius = {
  shell: "rounded-[1.375rem]",
  panel: "rounded-2xl",
  row: "rounded-xl",
  control: "rounded-full",
} as const;

export const controlHeight = { xs: "h-6", sm: "h-8", md: "h-9" } as const;

export const textSize = {
  title: "text-[0.9375rem]",
  body: "text-[0.8125rem]",
  meta: "text-xs",
  caption: "text-[0.6875rem]",
} as const;

/**
 * Solid fills are for anything that can stand on its own: nothing behind it may
 * show through.
 */
export const solid = {
  rest: "bg-surface-raised",
  hover: "hover:bg-surface-hover",
  focus: "focus-visible:bg-surface-focus",
  invalid:
    "aria-invalid:bg-negative-soft aria-invalid:focus-visible:bg-negative-soft-hover",
  danger: "bg-negative-soft hover:bg-negative-soft-hover",
} as const;

/**
 * See-through tints are only for things that sit inside a surface. The theme
 * has four strengths: bg-tint-faint, -soft, bg-tint and bg-tint-strong.
 */
export const tint = {
  inset: "bg-tint-soft",
  tile: "bg-tint",
  hover: "hover:bg-tint",
  selected: "bg-tint",
  /** The same, for the state attributes ui-sdk puts on list items. */
  states: "data-highlighted:bg-tint data-selected:bg-tint data-disabled:opacity-40",
  thumb: "bg-foreground/20 data-dragging:bg-foreground/40",
} as const;

/**
 * A text input with no field fill, in a composer or a search row. The tint
 * stands in for the outline it drops.
 */
export const bareInput =
  "rounded-lg bg-transparent outline-none placeholder:text-muted-foreground focus-visible:bg-tint-soft";

/*
 * A native scrollbar that looks like ScrollArea's: a 4px rounded thumb that
 * widens to 8px under the pointer, with no track or arrows, held clear of
 * rounded corners. The declarations are the ones the site gives its page, in
 * plain CSS so the two cannot render differently. Chrome ignores them once
 * `scrollbar-width` is set, so only other engines get that.
 */
const bar = [
  "[&::-webkit-scrollbar]:size-2.5 [&::-webkit-scrollbar-corner]:bg-transparent [&::-webkit-scrollbar-track]:m-2",
  "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:[border:3px_solid_transparent]",
  "[&::-webkit-scrollbar-thumb]:[background:color-mix(in_oklab,var(--foreground)_20%,transparent)_padding-box]",
  "[&::-webkit-scrollbar-thumb:hover]:[border-width:1px] [&::-webkit-scrollbar-thumb:active]:[border-width:1px]",
  "[&::-webkit-scrollbar-thumb:active]:[background-color:color-mix(in_oklab,var(--foreground)_40%,transparent)]",
  "not-supports-[selector(::-webkit-scrollbar)]:[scrollbar-color:color-mix(in_oklab,var(--foreground)_20%,transparent)_transparent] not-supports-[selector(::-webkit-scrollbar)]:[scrollbar-width:thin]",
].join(" ");
const noBar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Anything that scrolls. The hidden ones are strips that show their overflow another way. */
export const scrolling = {
  x: `overflow-x-auto ${bar}`,
  y: `overflow-y-auto ${bar}`,
  both: `overflow-auto ${bar}`,
  hiddenX: `overflow-x-auto ${noBar}`,
  hiddenY: `overflow-y-auto ${noBar}`,
} as const;

/** What lifts anything that floats off the page. */
export const floating =
  "bg-surface-inset text-foreground shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_10px_15px_-3px_rgb(0_0_0/0.1),0_4px_6px_-4px_rgb(0_0_0/0.06)] dark:bg-surface-raised dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_16px_40px_-12px_rgb(0_0_0/0.7)]";

/** A ui-sdk popup grows from its trigger and leaves faster than it came. */
export const popupMotion =
  "origin-(--transform-origin) transition-[opacity,scale] duration-[160ms] ease-ui-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-100 data-instant:transition-none data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none";

/** A floating list: menus and selects. Add a width. */
export const popup = `z-50 rounded-2xl p-1 outline-none ${floating} ${popupMotion}`;

/** The placeholder block of a loading state. */
export const skeleton =
  "block animate-pulse rounded-lg bg-tint motion-reduce:animate-none";

/** The key under a chart. */
export const legendRow =
  "mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground";
