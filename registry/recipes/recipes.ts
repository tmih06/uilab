// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
/**
 * The class recipes every component is built from. A look is changed here, once,
 * not in each component. Motion's JavaScript values live in motion-tokens.
 */

export const easeOut = "ease-[cubic-bezier(0.23,1,0.32,1)]";

/** Colour, press and fade changes on anything that responds to input. */
export const transition = `transition-[background-color,color,scale,opacity] duration-150 ${easeOut}`;
export const press = "active:scale-[0.97]";
export const disabled = "disabled:pointer-events-none disabled:opacity-40";

/** How a frame arrives: a fade and a short rise, a fade alone under reduced motion. */
export const entrance = `transition-[opacity,translate] duration-200 ${easeOut} starting:translate-y-1.5 starting:opacity-0 motion-reduce:starting:translate-y-0`;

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
  hover: "hover:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_7%)]",
  focus:
    "focus-visible:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_10%)]",
  invalid:
    "aria-invalid:bg-[color-mix(in_oklab,var(--negative)_12%,var(--surface-raised))]",
  danger:
    "bg-[color-mix(in_oklab,var(--negative)_16%,var(--surface))] hover:bg-[color-mix(in_oklab,var(--negative)_26%,var(--surface))]",
} as const;

/** See-through tints are only for things that sit inside a surface. */
export const tint = {
  inset: "bg-foreground/[0.04]",
  tile: "bg-foreground/[0.06]",
  hover: "hover:bg-foreground/[0.07]",
  selected: "bg-foreground/[0.07]",
  /** The same, for the state attributes ui-sdk puts on list items. */
  states:
    "data-highlighted:bg-foreground/[0.07] data-selected:bg-foreground/[0.07] data-disabled:opacity-40",
  thumb: "bg-foreground/20 data-dragging:bg-foreground/40",
} as const;
