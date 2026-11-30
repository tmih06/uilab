import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ArrowRight, BookOpen, GithubLogo } from "@phosphor-icons/react";
import { ButtonLink, IconLink, LinkCard, Pager, TextLink } from "@/components/ui/link";

<TextLink href="/docs/installation">Installation</TextLink>

<ButtonLink href="/components" variant="primary" size="md" icon={BookOpen}>
  Browse components
</ButtonLink>

<IconLink
  href="https://github.com/tmih06/uilab"
  external
  icon={GithubLogo}
  label="GitHub repository"
/>

<LinkCard
  href="/components/action-button"
  icon={BookOpen}
  meta="Foundation"
  title="Action Button"
  description="Variants, sizes, icons and loading for actions."
  aside={<ArrowRight weight="bold" className="size-4" aria-hidden="true" />}
/>

<Pager
  prev={{ href: "/components/surface", name: "Surface" }}
  next={{ href: "/components/text-field", name: "Text Field" }}
/>`,
  props: [
    {
      name: "href",
      type: "string",
      required: true,
      description:
        "Destination of every link primitive. `Pager` takes it on each `prev`/`next` item.",
    },
    {
      name: "external",
      type: "boolean",
      default: "false",
      description:
        'Opens in a new tab and merges `noreferrer` into `rel`; existing tokens such as Pager\'s `prev`/`next` are preserved. An explicit `target` still wins. Passing `target="_blank"` manually also gains `noreferrer`.',
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description:
        "Removes the href, sets aria-disabled, drops keyboard focus and dims the link.",
    },
    {
      name: "className",
      type: "string",
      description:
        "Merged with cn. Link primitives apply it to the anchor; Pager applies it to the nav (whose default top margin is mt-20) and each item also accepts one.",
    },
    {
      name: "TextLink",
      type: "<a>",
      description:
        "Inline muted-foreground link that becomes foreground on hover, matching breadcrumbs and footer links.",
    },
    {
      name: "ButtonLink.variant",
      type: '"primary" | "secondary" | "quiet" | "danger" | "raised"',
      default: '"secondary"',
      description:
        "The same visual variants as Button, including the flat surface-raised variant; use one primary per view.",
    },
    {
      name: "ButtonLink.size",
      type: '"xs" | "sm" | "md"',
      default: '"sm"',
      description: "Height 32px or 36px, matching Button.",
    },
    {
      name: "ButtonLink.icon / iconWeight",
      type: 'Icon / "fill" | "bold"',
      default: '— / "fill"',
      description: "Leading Phosphor icon; use bold for line glyphs such as arrows.",
    },
    {
      name: "IconLink.icon",
      type: "Icon",
      required: true,
      description: "Phosphor icon shown in the round icon-only anchor.",
    },
    {
      name: "IconLink.label",
      type: "string",
      required: true,
      description: "Accessible name; also the native title unless `title` is passed.",
    },
    {
      name: "IconLink.variant / size",
      type: "LinkVariant / LinkSize",
      default: '"quiet" / "sm"',
      description: "Same visual variants and 32px/36px icon sizes as IconButton.",
    },
    {
      name: "LinkCard.meta / title / description",
      type: "ReactNode",
      description:
        "Structured card content: small meta line, 15px medium title and 13px muted description.",
    },
    {
      name: "LinkCard.icon / iconWeight",
      type: 'Icon / "fill" | "bold"',
      default: '— / "fill"',
      description: "Leading icon in a tinted IconTile.",
    },
    {
      name: "LinkCard.aside",
      type: "ReactNode",
      description: "End-side content such as an arrow, external icon or metadata.",
    },
    {
      name: "LinkCard.children",
      type: "ReactNode",
      description:
        "Custom free-form card layout. When structured props are present too, children render after them.",
    },
    {
      name: "Pager.prev / next",
      type: "PagerLink",
      description:
        "Cards for the previous and next page. Items accept anchor props plus `name`; either may be omitted.",
    },
    {
      name: "Pager.labels",
      type: "Partial<PagerLabels>",
      default:
        '{\n  pagination: "Pagination",\n  previous: "Previous",\n  next: "Next"\n}',
      description:
        "Visible Previous/Next strings and the nav landmark's accessible name.",
    },
  ],
  types: `type LinkVariant = "primary" | "secondary" | "quiet" | "danger" | "raised";
type LinkSize = "xs" | "sm" | "md";

type PagerLink = Omit<LinkAnchorProps, "children" | "name"> & {
  href: string;
  name: React.ReactNode;
};

type PagerLabels = {
  pagination: string;
  previous: string;
  next: string;
};`,
};
