"use client";

import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  GithubLogo,
  Trash,
} from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import { ButtonLink, IconLink, LinkCard, Pager, TextLink } from "./link";

const copy: Record<
  DemoLocale,
  {
    installation: string;
    components: string;
    inlineStart: string;
    inlineMiddle: string;
    inlineEnd: string;
    browse: string;
    externalGuide: string;
    github: string;
    cardMeta: string;
    cardTitle: string;
    cardDescription: string;
    customMeta: string;
    customTitle: string;
    customDescription: string;
    previous: string;
    next: string;
    pagination: string;
    surface: string;
    actionButton: string;
    primary: string;
    secondary: string;
    quiet: string;
    danger: string;
    raised: string;
    primaryMd: string;
    disabled: string;
  }
> = {
  en: {
    installation: "installation",
    components: "components",
    inlineStart: "Move from",
    inlineMiddle: "to the",
    inlineEnd: "without leaving the text.",
    browse: "Browse components",
    externalGuide: "External guide",
    github: "GitHub repository",
    cardMeta: "Foundation",
    cardTitle: "Action Button",
    cardDescription: "Variants, sizes, icons and loading for the primary action layer.",
    customMeta: "Guide",
    customTitle: "Custom layout",
    customDescription: "Children compose freely inside the same interactive surface.",
    previous: "Previous",
    next: "Next",
    pagination: "Pagination",
    surface: "Surface",
    actionButton: "Action Button",
    primary: "Primary",
    secondary: "Secondary",
    quiet: "Quiet",
    danger: "Danger",
    raised: "Raised",
    primaryMd: "Primary md",
    disabled: "Disabled",
  },
  he: {
    installation: "התקנה",
    components: "רכיבים",
    inlineStart: "עוברים מ",
    inlineMiddle: "אל",
    inlineEnd: "בלי לצאת מהטקסט.",
    browse: "עיון ברכיבים",
    externalGuide: "מדריך חיצוני",
    github: "מאגר GitHub",
    cardMeta: "בסיס",
    cardTitle: "Action Button",
    cardDescription: "וריאציות, גדלים, אייקונים וטעינה לשכבת הפעולה הראשית.",
    customMeta: "מדריך",
    customTitle: "פריסה מותאמת",
    customDescription: "אפשר לשלוח ילדים חופשיים באותה משטח אינטראקטיבי.",
    previous: "הקודם",
    next: "הבא",
    pagination: "דפדוף",
    surface: "Surface",
    actionButton: "Action Button",
    primary: "ראשי",
    secondary: "משני",
    quiet: "שקט",
    danger: "מסוכן",
    raised: "מורם",
    primaryMd: "ראשי md",
    disabled: "מושבת",
  },
  ar: {
    installation: "التثبيت",
    components: "المكوّنات",
    inlineStart: "انتقل من",
    inlineMiddle: "إلى",
    inlineEnd: "دون مغادرة النص.",
    browse: "تصفّح المكوّنات",
    externalGuide: "دليل خارجي",
    github: "مستودع GitHub",
    cardMeta: "أساس",
    cardTitle: "Action Button",
    cardDescription: "أنماط وأحجام وأيقونات وتحميل لطبقة الإجراء الرئيسية.",
    customMeta: "دليل",
    customTitle: "تخطيط مخصص",
    customDescription: "يمكن تركيب المحتوى بحرية داخل السطح التفاعلي نفسه.",
    previous: "السابق",
    next: "التالي",
    pagination: "ترقيم الصفحات",
    surface: "Surface",
    actionButton: "Action Button",
    primary: "رئيسي",
    secondary: "ثانوي",
    quiet: "هادئ",
    danger: "خطر",
    raised: "مرتفع",
    primaryMd: "رئيسي md",
    disabled: "معطّل",
  },
};

export default function LinkDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const labels = {
    pagination: text.pagination,
    previous: text.previous,
    next: text.next,
  };
  const prev = { href: "/components/surface", name: text.surface };
  const next = { href: "/components/action-button", name: text.actionButton };

  if (variant === "Buttons") {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <ButtonLink href="#primary" variant="primary">
            {text.primary}
          </ButtonLink>
          <ButtonLink href="#secondary" variant="secondary">
            {text.secondary}
          </ButtonLink>
          <ButtonLink href="#quiet" variant="quiet">
            {text.quiet}
          </ButtonLink>
          <ButtonLink href="#danger" variant="danger" icon={Trash}>
            {text.danger}
          </ButtonLink>
          <ButtonLink href="#raised" variant="raised">
            {text.raised}
          </ButtonLink>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <ButtonLink href="#primary-md" variant="primary" size="md">
            {text.primaryMd}
          </ButtonLink>
          <ButtonLink href="#disabled" variant="secondary" size="md" disabled>
            {text.disabled}
          </ButtonLink>
          <IconLink
            href="#quiet-icon"
            icon={ArrowUpRight}
            iconWeight="bold"
            label={text.quiet}
          />
          <IconLink
            href="#secondary-icon"
            icon={BookOpen}
            label={text.secondary}
            variant="secondary"
          />
          <IconLink
            href="#primary-icon"
            icon={GithubLogo}
            label={text.primary}
            variant="primary"
            size="md"
          />
          <IconLink
            href="#danger-icon"
            icon={Trash}
            label={text.danger}
            variant="danger"
          />
        </div>
      </div>
    );
  }

  if (variant === "Cards") {
    return (
      <div className="grid w-full max-w-xl gap-3 sm:grid-cols-2">
        <LinkCard
          href="/components/action-button"
          icon={BookOpen}
          meta={text.cardMeta}
          title={text.cardTitle}
          description={text.cardDescription}
          aside={
            <ArrowRight
              weight="bold"
              className="size-4 rtl:-scale-x-100"
              aria-hidden="true"
            />
          }
        />
        <LinkCard href="https://github.com/tmih06/uilab" external>
          <span className="text-xs text-muted-foreground">{text.customMeta}</span>
          <span className="flex items-center justify-between gap-3 text-[0.9375rem] font-medium">
            {text.customTitle}
            <ArrowUpRight
              weight="bold"
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </span>
          <span className="text-[0.8125rem] text-muted-foreground">
            {text.customDescription}
          </span>
        </LinkCard>
      </div>
    );
  }

  if (variant === "Pager") {
    return (
      <div className="flex w-full max-w-xl flex-col gap-6">
        <Pager className="mt-0" labels={labels} prev={prev} next={next} />
        <Pager className="mt-0" labels={labels} next={next} />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-5">
      <p className="text-center text-[0.8125rem] leading-6 text-muted-foreground">
        {text.inlineStart}{" "}
        <TextLink href="/docs/installation">{text.installation}</TextLink>{" "}
        {text.inlineMiddle} <TextLink href="/components">{text.components}</TextLink>{" "}
        {text.inlineEnd}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ButtonLink href="/components" variant="primary">
          {text.browse}
        </ButtonLink>
        <ButtonLink
          href="https://uilab.tmih06.com/docs/installation"
          external
          variant="raised"
          icon={BookOpen}
        >
          {text.externalGuide}
        </ButtonLink>
        <IconLink
          href="https://github.com/tmih06/uilab"
          external
          icon={GithubLogo}
          label={text.github}
        />
      </div>
      <LinkCard
        href="/components/action-button"
        icon={BookOpen}
        meta={text.cardMeta}
        title={text.cardTitle}
        description={text.cardDescription}
        aside={
          <ArrowRight
            weight="bold"
            className="size-4 rtl:-scale-x-100"
            aria-hidden="true"
          />
        }
      />
      <Pager className="mt-0" labels={labels} prev={prev} next={next} />
    </div>
  );
}
