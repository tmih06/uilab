"use client";

import { ArrowClockwise, Check, PaperPlaneTilt, Trash, X } from "@phosphor-icons/react";
import { Button, CopyButton, IconButton } from "@/components/ui/action-button";
import type { ButtonVariant, ButtonSize } from "@/components/ui/action-button";
import type { Icon } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";

const copy: Record<
  DemoLocale,
  {
    applying: string;
    disabled: string;
    approve: string;
    retry: string;
    delete: string;
    dismiss: string;
    send: string;
    deny: string;
    cancel: string;
    discard: string;
    secondaryMd: string;
    open: string;
    usage: string;
    copy: string;
    copyValue: (label: string) => string;
    copied: string;
  }
> = {
  en: {
    applying: "Applying",
    disabled: "Disabled",
    approve: "Approve",
    retry: "Retry",
    delete: "Delete",
    dismiss: "Dismiss",
    send: "Send",
    deny: "Deny",
    cancel: "Cancel",
    discard: "Discard",
    secondaryMd: "Secondary md",
    open: "Open",
    usage: "Usage",
    copy: "Copy to clipboard",
    copyValue: (label) => `Copy ${label.toLowerCase()}`,
    copied: "Copied",
  },
  ar: {
    applying: "جارٍ التطبيق",
    disabled: "معطّل",
    approve: "موافقة",
    retry: "إعادة المحاولة",
    delete: "حذف",
    dismiss: "إغلاق",
    send: "إرسال",
    deny: "رفض",
    cancel: "إلغاء",
    discard: "حذف",
    secondaryMd: "ثانوي md",
    open: "فتح",
    usage: "الاستخدام",
    copy: "نسخ إلى الحافظة",
    copyValue: (label) => `نسخ ${label}`,
    copied: "نُسخ",
  },
};

const installCommand = "bunx shadcn@latest add action-button";

const specimenIcon = (key: string): Icon | undefined =>
  key === "check"
    ? Check
    : key === "send"
      ? PaperPlaneTilt
      : key === "trash"
        ? Trash
        : key === "x"
          ? X
          : undefined;

const specimenVariant = (key: string): ButtonVariant =>
  key === "secondary" ||
  key === "quiet" ||
  key === "danger" ||
  key === "raised" ||
  key === "primary"
    ? key
    : "primary";

const specimenSize = (key: string): ButtonSize =>
  key === "xs" || key === "md" ? key : "sm";

export default function ActionButtonDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const fullWidth = pgBoolean(playground, "fullWidth", false);
  const showGallery = pgBoolean(playground, "showGallery", true);
  const iconWeight =
    pgText(playground, "iconWeight", "fill") === "bold" ? "bold" : "fill";
  // On the detail page a specimen row shows the playground values; card
  // thumbnails and the quick view render the demo exactly as before.
  const specimen = playground && (
    <div
      className={
        fullWidth
          ? "flex w-full min-w-[220px] flex-col items-stretch gap-2"
          : "flex flex-wrap items-center justify-center gap-2"
      }
    >
      <Button
        variant={specimenVariant(pgText(playground, "variant", "primary"))}
        size={specimenSize(pgText(playground, "size", "sm"))}
        icon={specimenIcon(pgText(playground, "icon", "none"))}
        iconWeight={iconWeight}
        loading={pgBoolean(playground, "loading", false)}
        disabled={pgBoolean(playground, "disabled", false)}
        className={fullWidth ? "w-full" : undefined}
      >
        {pgText(playground, "label", "") || text.approve}
      </Button>
      {!fullWidth && (
        <IconButton
          icon={specimenIcon(pgText(playground, "icon", "none")) ?? Check}
          iconWeight={iconWeight}
          label={pgText(playground, "label", "") || text.approve}
          variant={specimenVariant(pgText(playground, "variant", "primary"))}
          size={specimenSize(pgText(playground, "size", "sm"))}
          loading={pgBoolean(playground, "loading", false)}
          disabled={pgBoolean(playground, "disabled", false)}
        />
      )}
    </div>
  );
  if (playground && !showGallery) {
    return specimen;
  }
  if (variant === "States") {
    return (
      <div className="flex flex-col items-center gap-4">
        {specimen}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" loading>
            {text.applying}
          </Button>
          <Button variant="secondary" disabled>
            {text.disabled}
          </Button>
          <Button variant="primary" size="md" icon={Check} iconWeight="bold">
            {text.approve}
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <IconButton
            icon={ArrowClockwise}
            iconWeight="bold"
            label={text.retry}
            variant="secondary"
          />
          <IconButton icon={Trash} label={text.delete} variant="danger" />
          <IconButton icon={X} iconWeight="bold" label={text.dismiss} />
          <IconButton
            icon={PaperPlaneTilt}
            label={text.send}
            variant="primary"
            size="md"
            className="rtl:[&_svg]:-scale-x-100"
          />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-4">
      {specimen}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary">{text.approve}</Button>
        <Button variant="secondary">{text.deny}</Button>
        <Button variant="quiet">{text.cancel}</Button>
        <Button variant="danger" icon={Trash}>
          {text.discard}
        </Button>
        <Button variant="raised">{text.open}</Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="primary"
          size="md"
          icon={PaperPlaneTilt}
          className="rtl:[&_svg]:-scale-x-100"
        >
          {text.send}
        </Button>
        <Button variant="secondary" size="md">
          {text.secondaryMd}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <CopyButton value={installCommand} />
        <CopyButton value={installCommand} label={text.usage} />
      </div>
    </div>
  );
}
