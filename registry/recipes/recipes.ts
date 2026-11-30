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
  invalid: "aria-invalid:bg-negative-soft",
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

/** A floating list or panel: menus, selects and popovers. */
export const popup =
  "origin-(--transform-origin) rounded-2xl bg-surface-inset text-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.28)] outline-none dark:bg-surface-raised dark:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)]";
