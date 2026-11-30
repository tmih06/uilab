"use client";

import { useEffect, useRef } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { ToneRewrite } from "./tone-rewrite";
import type { ToneRewriteFollowUp, ToneRewriteStatus, ToneValue } from "./tone-rewrite";

type RewriteId = "first" | "shorter" | "numbers" | "formal";

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

type Copy = {
  source: string;
  prompt: string;
  memo: string;
  hints: [string, string, string];
  lengths: [string, string, string];
  followUps: [string, string, string];
  rewrites: Record<RewriteId, Array<string>>;
  locale?: string;
};

/** The same Q3 rewrite in each language; model names and "Docs" stay as they are. */
const copy: Record<DemoLocale, Copy> = {
  en: {
    source:
      "Churn rose 4% in Q3, mostly in self-serve. Expansion revenue from 18 accounts offset it, net retention held at 112%.",
    prompt: "Turn this into 3 bullets for the investor update",
    memo: "Q3 board memo",
    hints: ["fastest", "best writing", "cheapest"],
    lengths: ["Concise", "Balanced", "Thorough"],
    followUps: ["Shorter", "Add numbers", "More formal"],
    rewrites: {
      first: [
        "Net retention held at 112% despite churn rising 4% in Q3, mostly in self-serve.",
        "Expansion revenue from 18 accounts more than covered the self-serve losses.",
        "Next: fix onboarding for self-serve, where most churn starts, and keep expanding accounts that convert.",
      ],
      shorter: [
        "Net retention held at 112% despite churn up 4%.",
        "Expansion from 18 accounts covered self-serve losses.",
        "Next: fix self-serve onboarding.",
      ],
      numbers: [
        "Net retention: 112%, with gross churn up 4 points in Q3.",
        "Expansion: 18 accounts offset the self-serve churn in full.",
        "Next: cut self-serve churn from 4% to 2% by fixing onboarding in Q4.",
      ],
      formal: [
        "Net revenue retention remained at 112% notwithstanding a 4% increase in churn.",
        "Expansion revenue across 18 accounts fully offset attrition in self-serve.",
        "We will prioritize self-serve onboarding improvements in the coming quarter.",
      ],
    },
  },
  ar: {
    source:
      "ارتفع معدل التسرّب 4% في الربع الثالث، معظمه في الخدمة الذاتية. وعوّضته إيرادات التوسّع من 18 حسابًا، فبقي صافي الاحتفاظ عند 112%.",
    prompt: "حوّل هذا إلى 3 نقاط لتحديث المستثمرين",
    memo: "مذكرة مجلس الإدارة للربع الثالث",
    hints: ["الأسرع", "أفضل كتابة", "الأرخص"],
    lengths: ["موجز", "متوازن", "مفصّل"],
    followUps: ["أقصر", "أضف أرقامًا", "أكثر رسمية"],
    rewrites: {
      first: [
        "بقي صافي الاحتفاظ بالإيرادات عند 112% رغم ارتفاع التسرّب 4% في الربع الثالث، ومعظمه في الخدمة الذاتية.",
        "غطّت إيرادات التوسّع من 18 حسابًا خسائر الخدمة الذاتية وزيادة.",
        "الخطوة التالية: إصلاح تجربة الانضمام في الخدمة الذاتية، حيث يبدأ معظم التسرّب، ومواصلة توسيع الحسابات التي تتحوّل.",
      ],
      shorter: [
        "بقي صافي الاحتفاظ عند 112% رغم ارتفاع التسرّب 4%.",
        "غطّى التوسّع من 18 حسابًا خسائر الخدمة الذاتية.",
        "الخطوة التالية: إصلاح الانضمام في الخدمة الذاتية.",
      ],
      numbers: [
        "صافي الاحتفاظ: 112%، مع ارتفاع إجمالي التسرّب 4 نقاط في الربع الثالث.",
        "التوسّع: 18 حسابًا عوّضت تسرّب الخدمة الذاتية بالكامل.",
        "الخطوة التالية: خفض تسرّب الخدمة الذاتية من 4% إلى 2% بإصلاح الانضمام في الربع الرابع.",
      ],
      formal: [
        "حافظ صافي الاحتفاظ بالإيرادات على مستوى 112% على الرغم من ارتفاع معدل التسرّب بنسبة 4%.",
        "عوّضت إيرادات التوسّع عبر 18 حسابًا التآكل في الخدمة الذاتية تعويضًا كاملًا.",
        "سنمنح الأولوية لتحسين تجربة الانضمام في الخدمة الذاتية خلال الربع المقبل.",
      ],
    },
    locale: "ar",
  },
};

const MODELS = ["chord-fast", "chord-pro", "chord-mini"] as const;
const MODEL_NAMES = ["Chord Fast", "Chord Pro", "Chord Mini"];
const LENGTHS = ["concise", "balanced", "thorough"] as const;
const FOLLOW_UPS: Array<{ id: RewriteId; nudge?: Partial<ToneValue> }> = [
  { id: "shorter", nudge: { y: -0.3 } },
  { id: "numbers" },
  { id: "formal", nudge: { x: -0.3 } },
];

const START: ToneValue = { x: 0, y: 0 };
const TARGET: ToneValue = { x: -0.55, y: -0.5 };

/**
 * Text lives in `copy`; the state only counts characters and words, so the
 * language can switch mid-run and the scene carries on.
 */
type State = {
  /** Characters of the scripted prompt typed so far, or what someone typed. */
  typed: number;
  custom: string | null;
  tone: ToneValue;
  status: ToneRewriteStatus;
  rewrite: RewriteId;
  /** Bullet being written and its word count. Zero words: nothing yet; Infinity: all of it. */
  bullet: number;
  words: number;
};

const settled: State = {
  typed: Infinity,
  custom: null,
  tone: TARGET,
  status: "done",
  rewrite: "first",
  bullet: 2,
  words: Infinity,
};

/** One step per word: the bullet being written grows, earlier ones stay. */
function streamSteps(bullets: Array<string>): Array<MockStep<State>> {
  const steps: Array<MockStep<State>> = [];
  bullets.forEach((bullet, b) => {
    const words = bullet.split(" ");
    words.forEach((_, w) => {
      steps.push({
        delay: (w === 0 && b > 0 ? 260 : 0) + 55 + ((w * 7919 + b) % 4) * 14,
        apply: (s) => ({ ...s, bullet: b, words: w + 1 }),
      });
    });
  });
  // Finished: the last bullet shows in full, whatever language is on screen now.
  steps.push({ delay: 220, apply: (s) => ({ ...s, status: "done", words: Infinity }) });
  return steps;
}

function script(c: Copy): Array<MockStep<State>> {
  const typing: Array<MockStep<State>> = Array.from(c.prompt, (_, i) => ({
    delay: 26 + ((i * 31) % 5) * 9,
    apply: (s) => ({ ...s, typed: i + 1 }),
  }));
  // The handle travels in two glides: toward Formal first, then up toward Brief.
  const glide: Array<MockStep<State>> = [
    { delay: 450, apply: (s) => ({ ...s, tone: { x: -0.3, y: -0.15 } }) },
    { delay: 320, apply: (s) => ({ ...s, tone: { x: -0.5, y: -0.4 } }) },
    { delay: 300, apply: (s) => ({ ...s, tone: TARGET }) },
  ];
  return [
    wait(700),
    ...typing,
    ...glide,
    {
      delay: 750,
      apply: (s) => ({ ...s, status: "writing", rewrite: "first", bullet: 0, words: 0 }),
    },
    wait(420),
    ...streamSteps(c.rewrites.first),
  ];
}

/** The bullets on screen: finished ones in full, the current one up to its word count. */
function visible(s: State, c: Copy): Array<string> {
  const bullets = c.rewrites[s.rewrite];
  if (!s.words) {
    return bullets.slice(0, s.bullet);
  }
  const partial = bullets[s.bullet]?.split(" ").slice(0, s.words).join(" ") ?? "";
  return [...bullets.slice(0, s.bullet), partial];
}

export default function ToneRewriteDemo({
  autoplay = true,
  thumbnail = false,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  thumbnail?: boolean;
  locale?: DemoLocale;
}) {
  const c = copy[locale];
  const { state, setState } = useMockRun<State>(
    autoplay
      ? {
          typed: 0,
          custom: null,
          tone: START,
          status: "idle",
          rewrite: "first",
          bullet: 0,
          words: 0,
        }
      : settled,
    autoplay ? script(c) : [],
    { autoplay },
  );

  // Reruns after the script: Send and the follow-up chips stream a new version.
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const run = (rewrite: RewriteId) => {
    stop();
    setState((s) => ({ ...s, status: "writing", rewrite, bullet: 0, words: 0 }));
    let at = 380;
    for (const step of streamSteps(c.rewrites[rewrite])) {
      at += step.delay;
      timers.current.push(setTimeout(() => setState(step.apply), at));
    }
  };

  const output = state.status === "idle" && !state.words ? [] : visible(state, c);
  const followUps: Array<ToneRewriteFollowUp> = FOLLOW_UPS.map((f, i) => ({
    ...f,
    label: c.followUps[i],
  }));
  return (
    <ToneRewrite
      attachment={thumbnail ? undefined : { name: c.memo, words: 142, origin: "Docs" }}
      onRemoveAttachment={() => {}}
      sourceWords={142}
      source={c.source}
      prompt={state.custom ?? c.prompt.slice(0, state.typed)}
      onPromptChange={(custom) => setState((s) => ({ ...s, custom }))}
      models={MODELS.map((value, i) => ({
        value,
        label: MODEL_NAMES[i],
        hint: c.hints[i],
      }))}
      lengths={LENGTHS.map((value, i) => ({ value, label: c.lengths[i] }))}
      tone={state.tone}
      onToneChange={(tone) => setState((s) => ({ ...s, tone }))}
      status={state.status}
      output={output}
      progress={
        state.status === "idle"
          ? undefined
          : { current: Math.max(output.length, 1), total: 3 }
      }
      onAttach={() => {}}
      onVoice={() => {}}
      onSend={() => run("first")}
      onStop={() => {
        stop();
        setState((s) => ({ ...s, status: "done" }));
      }}
      onReplace={() => {}}
      onInsert={() => {}}
      followUps={thumbnail ? [] : followUps}
      onFollowUp={(f) => {
        // The chips are built from FOLLOW_UPS, so the id is always a rewrite key.
        if (isKeyOf(f.id, c.rewrites)) {
          run(f.id);
        }
      }}
    />
  );
}
