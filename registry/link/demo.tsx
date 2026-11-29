import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react";
import { ButtonLink, IconLink, LinkCard, Pager, TextLink } from "@/components/ui/link";

export default function LinkDemo({ variant }: { variant?: string }) {
  if (variant === "Pager") {
    return (
      <div className="w-full max-w-xl">
        <Pager
          prev={{ href: "/components/surface", name: "Surface" }}
          next={{ href: "/components/action-button", name: "Action Button" }}
        />
      </div>
    );
  }
  return (
    <div className="flex max-w-md flex-col items-start gap-4">
      <TextLink href="/components">Read the documentation</TextLink>
      <div className="flex items-center gap-2">
        <ButtonLink href="/components" variant="primary">
          Browse components
        </ButtonLink>
        <ButtonLink
          href="https://example.com"
          external
          icon={ArrowUpRight}
          iconWeight="bold"
          variant="raised"
        >
          External reference
        </ButtonLink>
        <IconLink
          href="https://github.com"
          external
          icon={GithubLogo}
          label="GitHub repository"
        />
      </div>
      <LinkCard href="/components" className="w-full px-5 py-4">
        <span className="text-[0.8125rem] text-muted-foreground">Next</span>
        <span className="font-medium">A larger linked destination</span>
      </LinkCard>
    </div>
  );
}
