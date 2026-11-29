import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ButtonLink, IconLink, LinkCard, Pager, TextLink } from "@/components/ui/link";

<TextLink href="/docs">Docs</TextLink>
<ButtonLink href="/components" variant="primary">Browse</ButtonLink>
<Pager prev={{ href: "/a", name: "Previous" }} next={{ href: "/c", name: "Next" }} />`,
  props: [
    {
      name: "TextLink",
      type: "<a>",
      description: "Inline muted-to-foreground text link.",
    },
    {
      name: "ButtonLink",
      type: "<a> + variant/size/icon",
      description: "Anchor with the action-button visual variants.",
    },
    {
      name: "IconLink",
      type: "<a> + icon/label",
      description: "Round icon-only anchor; label is required for accessibility.",
    },
    {
      name: "LinkCard",
      type: "<a>",
      description: "Interactive surface card link for larger destinations.",
    },
    {
      name: "Pager",
      type: "{ prev?, next? }",
      description: "Previous/next article navigation as linked cards.",
    },
    {
      name: "external",
      type: "boolean",
      description: "Adds target=_blank and rel=noreferrer to link primitives.",
    },
  ],
};
