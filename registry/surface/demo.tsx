"use client";

import { Brain, Gauge, ShieldCheck } from "@phosphor-icons/react";
import { Panel, Inset, Shell, ShellHeader } from "@/components/ui/surface";
import { StatusPill } from "@/components/ui/status-pill";
import type { Icon } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgNumber, pgText } from "@/lib/playground";

/** Keeps a Latin name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

const copy: Record<
  DemoLocale,
  {
    permissions: string;
    waiting: string;
    rateLimits: string;
    tier: string;
    healthy: string;
    noIcon: string;
    noIconSubtitle: string;
    shell: string;
    shellSubtitle: string;
    panel: string;
    panelText: string;
    inset: string;
    footer: string;
  }
> = {
  en: {
    permissions: "Permission requests",
    waiting: "4 waiting",
    rateLimits: "Rate limits",
    tier: "opus-5.5 · Tier 3",
    healthy: "Healthy",
    noIcon: "No icon",
    noIconSubtitle: "The title lines up with panel content",
    shell: "Shell",
    shellSubtitle: "Headers and footers sit in its padding",
    panel: "Panel",
    panelText: "Main content, one step lighter or darker than the shell.",
    inset: "Inset — code, payloads and details, one level deeper",
    footer: "Footer text lives in the shell too.",
  },
  ar: {
    permissions: "طلبات الأذونات",
    waiting: "4 قيد الانتظار",
    rateLimits: "حدود المعدّل",
    tier: `${ltr("opus-5.5")} · المستوى 3`,
    healthy: "سليم",
    noIcon: "بلا أيقونة",
    noIconSubtitle: "يصطف العنوان مع محتوى اللوحة",
    shell: "Shell",
    shellSubtitle: "الترويسة والتذييل يقعان في حشوته",
    panel: "Panel",
    panelText: "المحتوى الرئيسي، أفتح أو أغمق بدرجة واحدة من الإطار.",
    inset: "Inset — الشيفرة والحمولات والتفاصيل، بمستوى أعمق",
    footer: "نص التذييل يعيش داخل الإطار أيضًا.",
  },
};

const headerIconOf = (key: string): Icon | undefined =>
  key === "brain"
    ? Brain
    : key === "shield"
      ? ShieldCheck
      : key === "gauge"
        ? Gauge
        : undefined;

export default function SurfaceDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const headerIcon = headerIconOf(
    pgText(playground, "icon", variant === "Headers" ? "shield" : "brain"),
  );
  if (variant === "Headers") {
    return (
      <div className="flex w-full max-w-md flex-col gap-3">
        <Shell>
          <ShellHeader
            icon={headerIcon}
            title={pgText(playground, "title", "") || text.permissions}
            aside={
              <span className="text-[0.8125rem] text-muted-foreground">
                {text.waiting}
              </span>
            }
          />
          <Panel className="h-14" />
        </Shell>
        <Shell>
          <ShellHeader
            icon={Gauge}
            title={text.rateLimits}
            subtitle={pgText(playground, "subtitle", "") || text.tier}
            aside={
              <StatusPill tone="positive" size="sm">
                {text.healthy}
              </StatusPill>
            }
          />
          <Panel className="h-14" />
        </Shell>
        <Shell>
          <ShellHeader title={text.noIcon} subtitle={text.noIconSubtitle} />
          <Panel className="h-14" />
        </Shell>
      </div>
    );
  }

  const asideBadge = pgText(playground, "asideBadge", "none");
  const panelCount = Math.min(3, Math.max(1, pgNumber(playground, "panelCount", 1)));
  const aside =
    asideBadge === "status" ? (
      <StatusPill tone="positive" size="sm">
        {text.healthy}
      </StatusPill>
    ) : asideBadge === "count" ? (
      <span className="text-[0.8125rem] text-muted-foreground">{text.waiting}</span>
    ) : undefined;

  return (
    <Shell className="max-w-md">
      <ShellHeader
        icon={headerIcon}
        title={pgText(playground, "title", "") || text.shell}
        subtitle={pgText(playground, "subtitle", "") || text.shellSubtitle}
        aside={aside}
      />
      <div className="flex flex-col gap-1.5">
        <Panel className="p-4">
          <p className="text-sm">{text.panel}</p>
          <p className="mb-3 text-[0.8125rem] text-muted-foreground">{text.panelText}</p>
          {pgBoolean(playground, "showInset", true) && (
            <Inset className="px-3.5 py-3 font-mono text-xs text-muted-foreground">
              {text.inset}
            </Inset>
          )}
        </Panel>
        {panelCount >= 2 && (
          <Panel className="p-4">
            <p className="text-sm">{text.rateLimits}</p>
            <p className="text-[0.8125rem] text-muted-foreground">{text.tier}</p>
          </Panel>
        )}
        {panelCount >= 3 && (
          <Panel className="p-4">
            <p className="text-sm">{text.permissions}</p>
            <p className="text-[0.8125rem] text-muted-foreground">{text.waiting}</p>
          </Panel>
        )}
      </div>
      {pgBoolean(playground, "showFooter", true) && (
        <p className="px-3.5 py-3 text-[0.8125rem] text-muted-foreground">
          {text.footer}
        </p>
      )}
    </Shell>
  );
}
