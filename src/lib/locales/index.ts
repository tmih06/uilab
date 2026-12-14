import type { Messages } from "@/components/ui/i18n";

type Language = {
  /** In its own script, as the switch shows it. */
  name: string;
  /** BCP 47 tag for numbers and dates. */
  locale: string;
  dir: "ltr" | "rtl";
  /** The component strings, loaded on first use. English is built in. */
  load: () => Promise<Messages | undefined>;
};

/** To add a language, write `./<code>.tsx` and add it here. */
export const languages = {
  en: {
    name: "English",
    locale: "en-US",
    dir: "ltr",
    load: () => Promise.resolve(undefined),
  },
  ar: {
    name: "العربية",
    locale: "ar",
    dir: "rtl",
    load: async () => (await import("./ar")).ar,
  },
} satisfies Record<string, Language>;

export type LanguageCode = keyof typeof languages;
