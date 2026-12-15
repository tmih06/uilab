"use client";

import { CheckCircle, Clock, Warning, XCircle } from "@phosphor-icons/react";
import { HueTag, StatusPill, Tag } from "@/components/ui/status-pill";
import type { StatusTone } from "@/components/ui/status-pill";
import type { Icon } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";

const copy: Record<
  DemoLocale,
  {
    queued: string;
    running: string;
    done: string;
    failed: string;
    review: string;
    waiting: string;
    healthy: string;
    risk: string;
  }
> = {
  en: {
    queued: "Queued",
    running: "Running",
    done: "Done",
    failed: "Failed",
    review: "Needs review",
    waiting: "Waiting",
    healthy: "Healthy",
    risk: "High risk",
  },
  ar: {
    queued: "في قائمة الانتظار",
    running: "قيد التشغيل",
    done: "اكتمل",
    failed: "فشل",
    review: "يحتاج إلى مراجعة",
    waiting: "قيد الانتظار",
    healthy: "سليم",
    risk: "خطورة عالية",
  },
};

const specimenIcon = (key: string): Icon | undefined =>
  key === "check"
    ? CheckCircle
    : key === "clock"
      ? Clock
      : key === "warning"
        ? Warning
        : key === "x"
          ? XCircle
          : undefined;

const specimenTone = (key: string): StatusTone =>
  key === "neutral" || key === "brand" || key === "negative" || key === "warning"
    ? key
    : "positive";

export default function StatusPillDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  // On the detail page a specimen pill shows the playground values; card
  // thumbnails and the quick view render the demo exactly as before.
  const specimen = playground && (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <StatusPill
        tone={specimenTone(pgText(playground, "tone", "positive"))}
        size={pgText(playground, "size", "md") === "sm" ? "sm" : "md"}
        icon={specimenIcon(pgText(playground, "icon", "check"))}
        mono={pgBoolean(playground, "mono", false)}
      >
        {pgText(playground, "text", "") || text.done}
      </StatusPill>
    </div>
  );
  if (variant === "Tags") {
    return (
      <div className="flex flex-col items-center gap-3">
        {specimen}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <HueTag strong seed="reusable">
            #reusable
          </HueTag>
          <HueTag seed="input">#input</HueTag>
          <HueTag size="sm" seed="feedback">
            #feedback
          </HueTag>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <StatusPill mono>opus-5.5</StatusPill>
          <StatusPill mono size="sm">
            128k ctx
          </StatusPill>
          <Tag>http</Tag>
          <Tag>stdio</Tag>
          <Tag>feat/onboarding-de</Tag>
          <Tag>.tsx</Tag>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-4">
      {specimen}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <StatusPill>{text.queued}</StatusPill>
        <StatusPill tone="brand">{text.running}</StatusPill>
        <StatusPill tone="positive" icon={CheckCircle}>
          {text.done}
        </StatusPill>
        <StatusPill tone="negative" icon={XCircle}>
          {text.failed}
        </StatusPill>
        <StatusPill tone="warning" icon={Warning}>
          {text.review}
        </StatusPill>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <StatusPill size="sm" icon={Clock}>
          {text.waiting}
        </StatusPill>
        <StatusPill size="sm" tone="positive">
          {text.healthy}
        </StatusPill>
        <StatusPill size="sm" tone="negative">
          {text.risk}
        </StatusPill>
      </div>
    </div>
  );
}
