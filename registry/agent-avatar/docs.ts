import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Avatar, AvatarGroup, PALETTES } from "@/components/ui/agent-avatar";

<Avatar
  name="Maria Mitchell"
  variant="blocks"
  size={48}
  shape="circle"
  colors={PALETTES.vivid}
  interactive
/>

{/* Pin one of the 118 characters, recolor it, or use a photo fallback. */}
<Avatar name="Maria Mitchell" avatar="profiles/blue-boater" season="winter" src={user.photoUrl} />

{/* Match --avatar-gap to the surface the group sits on. */}
<div className="[--avatar-gap:var(--surface-inset)]">
  <AvatarGroup people={participants} max={4} variant="pixels" />
</div>`,
  props: [
    {
      name: "name",
      type: "string",
      required: true,
      description: "Deterministic seed and default accessible name.",
    },
    {
      name: "variant",
      type: '"all" | "doodles" | "blocks" | "profiles" | "bloom" | "stamps" | "pixels"',
      default: '"all"',
      description: "Character pack. All chooses deterministically from the core packs.",
    },
    {
      name: "avatar",
      type: "AvatarId | string",
      description:
        'Pin a character by ID ("doodles/winking") or slug instead of using the seed.',
    },
    {
      name: "size",
      type: '"xs" | "sm" | "md" | "lg" | number | string',
      default: '"md"',
      description:
        "uilab tokens are 20, 28, 36 and 48px; numbers and CSS lengths pass through to Winkfold.",
    },
    {
      name: "colors",
      type: "PaletteName | readonly string[]",
      description:
        "Built-in palette name or custom CSS color array used for deterministic recoloring.",
    },
    {
      name: "shape / square",
      type: '"auto" | "circle" | "squircle" | "square" / boolean',
      default: "kind-dependent",
      description:
        "Framing shape. square is Winkfold's boring-avatars compatibility alias.",
    },
    {
      name: "kind",
      type: '"agent" | "person"',
      default: '"person"',
      description:
        "uilab convenience default: agents are squircles, people circles; shape wins.",
    },
    {
      name: "season",
      type: '"auto" | "spring" | "summer" | "autumn" | "winter"',
      description: "Pin a seasonal edition or follow the UTC season with auto.",
    },
    {
      name: "motion",
      type: '"auto" | "hover" | "always" | "off"',
      default: '"auto"',
      description: "Animation mode; auto respects prefers-reduced-motion.",
    },
    {
      name: "interactive",
      type: "boolean",
      default: "false",
      description:
        "Eye tracking, face tilt, click pop, keyboard reactions and focus styles.",
    },
    {
      name: "reaction / onReaction",
      type: '"delight" | "curious" | "sleepy" | null / callback',
      description:
        "Controlled Profiles reaction, or a callback when an interactive avatar reacts.",
    },
    {
      name: "background",
      type: "string",
      description: "Explicit CSS backdrop color behind the avatar.",
    },
    {
      name: "src / alt / imgProps / onImageError",
      type: "string / string / object / callback",
      description:
        "Optional photo; empty or broken images fall back to the deterministic SVG.",
    },
    {
      name: "title",
      type: "boolean | string",
      default: "true",
      description:
        "Accessible title. True uses name; false hides decorative non-interactive SVGs; status is appended.",
    },
    {
      name: "status",
      type: '"online" | "away" | "busy" | "working"',
      description: "uilab presence badge in the corner; working spins.",
    },
    {
      name: "embedStyles / nonce",
      type: 'boolean | "inline" / string',
      default: "true",
      description:
        "Deduplicate Winkfold CSS, inline it per SVG, or use an external stylesheet with a CSP nonce.",
    },
    {
      name: "AvatarGroup.people / max",
      type: "AvatarGroupPerson[] / number",
      description:
        "Overlapping decorative avatars with names in tooltips; the rest collapse into +N.",
    },
    {
      name: "AvatarGroup overlapping",
      type: "overlap / ringColor / ringWidth",
      description:
        "Tune the pixel overlap and the separator ring. Shared Winkfold props apply to every member.",
    },
    {
      name: "labels",
      type: "Partial<AvatarLabels>",
      description:
        'Your own UI strings (status names, participants, and N more…), for translating; AvatarGroup passes them on. Right-to-left works under `dir="rtl"`.',
    },
  ],
  types: `/* CSS variable: --avatar-gap — the colour of the gap around badges and
   overlapping avatars. Defaults to var(--background). */

/* Re-exported Winkfold helpers: ALL_AVATARS, PALETTES, resolveAvatar,
   renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet and hashSeed. */`,
};
