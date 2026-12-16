"use client";

import { ChatsCircle, Megaphone, Newspaper, PaperPlaneTilt } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@registry/use-mock-run/use-mock-run";
import type { MockStep } from "@registry/use-mock-run/use-mock-run";
import { AgentQuestion } from "./agent-question";
import type { AgentQuestionData, QuestionAnswer } from "./agent-question";

/** Keeps a Latin name or a number run in reading order inside RTL text. */
const ltr = (text: string) => `\u2066${text}\u2069`;

type Copy = {
  single: AgentQuestionData;
  multiple: AgentQuestionData;
};

const icons = {
  banner: Megaphone,
  email: PaperPlaneTilt,
  blog: Newspaper,
  discord: ChatsCircle,
};

/** Builds the release question from translated text; icons and ids stay the same. */
const announce = (
  question: string,
  options: Record<keyof typeof icons, [string, string]>,
  reason: string,
): AgentQuestionData => ({
  question,
  options: Object.keys(icons)
    .filter((id): id is keyof typeof icons => id in icons)
    .map((id) => ({
      id,
      label: options[id][0],
      description: options[id][1],
      icon: icons[id],
    })),
  multiple: true,
  suggested: { optionId: "banner", reason },
});

/** The same two questions in each demo language; Arabic shows the RTL layout. */
const copy: Record<DemoLocale, Copy> = {
  en: {
    single: {
      question: "Which locale should the new onboarding emails ship in first?",
      options: [
        { id: "de", label: "German", description: "31% of last month's sign-ups" },
        { id: "fr", label: "French", description: "18% · footer needs a legal review" },
        { id: "ja", label: "Japanese", description: "12% · longest translation queue" },
        {
          id: "pt",
          label: "Portuguese (Brazil)",
          description: "9% · glossary not started",
        },
      ],
      allowOther: true,
      suggested: {
        optionId: "de",
        reason: "the glossary is done and it's the biggest group.",
      },
    },
    multiple: announce(
      "Where should the 2.4 release be announced?",
      {
        banner: ["In-app banner", "Seen by daily users"],
        email: ["Newsletter", "41k subscribers"],
        blog: ["Blog post", "Long-form, for search"],
        discord: ["Discord", "#announcements"],
      },
      "most users open the app daily.",
    ),
  },
  ar: {
    single: {
      question: "بأي لغة نُطلق رسائل التسجيل الجديدة أولًا؟",
      options: [
        { id: "de", label: "الألمانية", description: "31% من تسجيلات الشهر الماضي" },
        {
          id: "fr",
          label: "الفرنسية",
          description: "18% · التذييل يحتاج إلى مراجعة قانونية",
        },
        { id: "ja", label: "اليابانية", description: "12% · أطول قائمة ترجمة" },
        {
          id: "pt",
          label: "البرتغالية (البرازيل)",
          description: "9% · لم يبدأ العمل على المسرد",
        },
      ],
      allowOther: true,
      suggested: {
        optionId: "de",
        reason: "المسرد جاهز وهي الفئة الأكبر.",
      },
    },
    multiple: announce(
      `أين نعلن عن الإصدار ${ltr("2.4")}؟`,
      {
        banner: ["لافتة داخل التطبيق", "يراها المستخدمون اليوميون"],
        email: ["النشرة البريدية", `${ltr("41k")} مشترك`],
        blog: ["تدوينة", "محتوى مطوّل لمحركات البحث"],
        discord: ["Discord", ltr("#announcements")],
      },
      "معظم المستخدمين يفتحون التطبيق يوميًا.",
    ),
  },
};

type State = {
  selected: Array<string>;
  status: "pending" | "answered" | "delegated";
  answer?: QuestionAnswer;
};

const singleScript: Array<MockStep<State>> = [
  wait(2400),
  {
    delay: 0,
    apply: (s) => ({ ...s, status: "answered", answer: { optionIds: ["de"] } }),
  },
];

const multipleScript: Array<MockStep<State>> = [
  wait(1600),
  { delay: 0, apply: (s) => ({ ...s, selected: ["banner"] }) },
  { delay: 800, apply: (s) => ({ ...s, selected: ["banner", "discord"] }) },
  wait(1300),
  {
    delay: 0,
    apply: (s) => ({ ...s, status: "answered", answer: { optionIds: s.selected } }),
  },
];

export default function AgentQuestionDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const isMultiple = variant === "Multiple";
  const { state, setState } = useMockRun<State>(
    { selected: [], status: "pending" },
    isMultiple ? multipleScript : singleScript,
    { autoplay },
  );

  if (variant === "Skeleton") {
    return (
      <AgentQuestion data={null} loading skeleton={{ count: 4 }} onDelegate={() => {}} />
    );
  }

  return (
    <AgentQuestion
      data={isMultiple ? text.multiple : text.single}
      agent={isMultiple ? "launch-agent" : "Claude"}
      status={state.status}
      answer={state.answer}
      selected={state.selected}
      onSelectedChange={(selected) => setState((s) => ({ ...s, selected }))}
      onSubmit={(answer) => setState((s) => ({ ...s, status: "answered", answer }))}
      onDelegate={() => setState((s) => ({ ...s, status: "delegated" }))}
      onUndo={() => setState({ selected: [], status: "pending" })}
    />
  );
}
