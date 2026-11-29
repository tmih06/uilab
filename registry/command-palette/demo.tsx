"use client";

import {
  Archive,
  BookOpen,
  Copy,
  FilePlus,
  FolderPlus,
  Gear,
  Keyboard,
  Moon,
  Brain,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { CommandDialog, CommandPalette, SearchTrigger } from "./command-palette";
import type { CommandDialogLabels, CommandPaletteGroup } from "./command-palette";

const copy: Record<
  DemoLocale,
  {
    groups: Array<CommandPaletteGroup>;
    ran: string;
    hint: string;
    labels?: Partial<CommandDialogLabels>;
    triggerSearch?: string;
  }
> = {
  en: {
    groups: [
      {
        id: "actions",
        label: "Actions",
        items: [
          { value: "new-file", label: "New file", icon: FilePlus, shortcut: "mod+n" },
          { value: "new-folder", label: "New folder", icon: FolderPlus },
          {
            value: "copy-path",
            label: "Copy path",
            icon: Copy,
            shortcut: "mod+shift+c",
            keywords: ["clipboard", "location"],
          },
        ],
      },
      {
        id: "navigate",
        label: "Navigate",
        items: [
          { value: "docs", label: "Open documentation", icon: BookOpen },
          {
            value: "settings",
            label: "Go to settings",
            icon: Gear,
            shortcut: "mod+shift+s",
          },
          {
            value: "shortcuts",
            label: "Keyboard shortcuts",
            icon: Keyboard,
            keywords: ["hotkeys", "keys"],
          },
        ],
      },
      {
        id: "preferences",
        label: "Preferences",
        items: [
          {
            value: "theme",
            label: "Toggle dark mode",
            icon: Moon,
            keywords: ["theme", "light", "appearance"],
          },
          { value: "model", label: "Change model…", icon: Brain },
          { value: "archive", label: "Archive project", icon: Archive, disabled: true },
        ],
      },
    ],
    ran: "Ran",
    hint: "or press ⌘K / Ctrl+K anywhere",
  },
  he: {
    groups: [
      {
        id: "actions",
        label: "פעולות",
        items: [
          { value: "new-file", label: "קובץ חדש", icon: FilePlus, shortcut: "mod+n" },
          { value: "new-folder", label: "תיקייה חדשה", icon: FolderPlus },
          {
            value: "copy-path",
            label: "העתקת נתיב",
            icon: Copy,
            shortcut: "mod+shift+c",
            keywords: ["clipboard", "location"],
          },
        ],
      },
      {
        id: "navigate",
        label: "ניווט",
        items: [
          { value: "docs", label: "פתיחת התיעוד", icon: BookOpen },
          {
            value: "settings",
            label: "מעבר להגדרות",
            icon: Gear,
            shortcut: "mod+shift+s",
          },
          {
            value: "shortcuts",
            label: "קיצורי מקלדת",
            icon: Keyboard,
            keywords: ["hotkeys", "keys"],
          },
        ],
      },
      {
        id: "preferences",
        label: "העדפות",
        items: [
          {
            value: "theme",
            label: "החלפת מצב כהה",
            icon: Moon,
            keywords: ["theme", "light", "appearance"],
          },
          { value: "model", label: "החלפת מודל…", icon: Brain },
          {
            value: "archive",
            label: "העברת הפרויקט לארכיון",
            icon: Archive,
            disabled: true,
          },
        ],
      },
    ],
    ran: "הופעל",
    hint: "או הקישו ⌘K / Ctrl+K בכל מקום",
    labels: {
      title: "לוח פקודות",
      input: "חיפוש פקודות",
      placeholder: "הקלידו פקודה או חפשו…",
      empty: "אין תוצאות.",
    },
    triggerSearch: "חיפוש…",
  },
  ar: {
    groups: [
      {
        id: "actions",
        label: "إجراءات",
        items: [
          { value: "new-file", label: "ملف جديد", icon: FilePlus, shortcut: "mod+n" },
          { value: "new-folder", label: "مجلد جديد", icon: FolderPlus },
          {
            value: "copy-path",
            label: "نسخ المسار",
            icon: Copy,
            shortcut: "mod+shift+c",
            keywords: ["clipboard", "location"],
          },
        ],
      },
      {
        id: "navigate",
        label: "تنقل",
        items: [
          { value: "docs", label: "فتح التوثيق", icon: BookOpen },
          {
            value: "settings",
            label: "الانتقال إلى الإعدادات",
            icon: Gear,
            shortcut: "mod+shift+s",
          },
          {
            value: "shortcuts",
            label: "اختصارات لوحة المفاتيح",
            icon: Keyboard,
            keywords: ["hotkeys", "keys"],
          },
        ],
      },
      {
        id: "preferences",
        label: "التفضيلات",
        items: [
          {
            value: "theme",
            label: "تبديل الوضع الداكن",
            icon: Moon,
            keywords: ["theme", "light", "appearance"],
          },
          { value: "model", label: "تغيير النموذج…", icon: Brain },
          { value: "archive", label: "أرشفة المشروع", icon: Archive, disabled: true },
        ],
      },
    ],
    ran: "تم التشغيل",
    hint: "أو اضغط ⌘K / Ctrl+K في أي مكان",
    labels: {
      title: "لوحة الأوامر",
      input: "البحث في الأوامر",
      placeholder: "اكتب أمرًا أو ابحث…",
      empty: "لا توجد نتائج.",
    },
    triggerSearch: "بحث…",
  },
};

export default function CommandPaletteDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const [lastRun, setLastRun] = useState<string | null>(null);
  const labelOf = (value: string) =>
    text.groups.flatMap((group) => group.items).find((item) => item.value === value)
      ?.label ?? value;

  if (variant === "Inline") {
    return (
      <div className="w-full max-w-xl overflow-hidden rounded-[1.375rem] bg-surface p-1.5">
        <CommandPalette
          groups={text.groups}
          labels={text.labels}
          onAction={(value) => setLastRun(labelOf(value))}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <CommandDialog
        groups={text.groups}
        labels={text.labels}
        trigger={
          <SearchTrigger
            className="w-64"
            labels={text.triggerSearch ? { search: text.triggerSearch } : undefined}
          />
        }
        onAction={(value) => setLastRun(labelOf(value))}
      />
      <p className="h-4 text-xs text-muted-foreground">
        {lastRun ? `${text.ran}: ${lastRun}` : text.hint}
      </p>
    </div>
  );
}
