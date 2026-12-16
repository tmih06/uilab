"use client";

import { useEffect, useMemo, useState } from "react";
import { ICONS } from "@yusufceng1z/ding";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select-field";
import { Inset, Panel, Shell } from "@/components/ui/surface";
import { Toaster, toast } from "@/components/ui/toast";
import type {
  HeldMode,
  Position,
  SpringSettings,
  Theme,
  ToastIcons,
  ToastOptions,
  ToastPatch,
  ToastType,
} from "@/components/ui/toast";

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Keeps a Latin name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

const positions: Array<Position> = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];
const heldModes: Array<HeldMode> = ["list", "queue", "replace"];
const isPosition = (value: string): value is Position =>
  positions.some((position) => position === value);
const toastTypes: Array<ToastType> = ["success", "error", "warning", "info", "loading"];

const defaultIcons = Object.fromEntries(
  Object.entries(ICONS).map(([type, paths]) => [type, [...paths]]),
) as ToastIcons;

const heartIcons: ToastIcons = {
  success: [
    "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18",
    "M12 16.4s-3.8-2.3-3.8-5a2.1 2.1 0 0 1 3.8-1.2a2.1 2.1 0 0 1 3.8 1.2c0 2.7-3.8 5-3.8 5z",
  ],
};

type MotionPreset = "default" | "soft" | "snappy";

const motionSprings: Record<MotionPreset, SpringSettings> = {
  default: {
    enter: { stiffness: 320, damping: 26 },
    morph: { stiffness: 340, damping: 27 },
    stack: { stiffness: 400, damping: 36 },
  },
  soft: {
    enter: { stiffness: 170, damping: 12 },
    morph: { stiffness: 220, damping: 15 },
  },
  snappy: {
    enter: { stiffness: 520, damping: 32 },
    morph: { stiffness: 560, damping: 34 },
  },
};

const avatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='16' fill='%236d5cff'/%3E%3Ccircle cx='16' cy='12' r='5' fill='white'/%3E%3Cpath d='M7 27c1.8-5 5.2-7.5 9-7.5s7.2 2.5 9 7.5' fill='white'/%3E%3C/svg%3E";

const en = {
  copied: "Link copied",
  now: "now",
  archived: "Chat archived",
  chatName: "German onboarding emails",
  undo: "Undo",
  restored: "Restored",
  exporting: "Exporting conversation…",
  exported: "Exported to Markdown",
  exportFailed: "Export failed",
  unreachable: "Couldn't reach linear",
  timedOut: "The MCP server timed out.",
  memory: "Memory updated",
  memoryHint: "Prefers PRs opened as drafts",
  couldntSend: "Couldn't send",
  checkConnection: "Check your connection.",
  saving: "Saving…",
  saved: "Saved",
  failed: "Failed",
  deleted: "Message deleted",
  storage: "Storage almost full",
  storageHint: "128 MB left in the shared workspace.",
  updateAvailable: "Update available",
  updateHint: "Ding 0.0.10 is ready to install.",
  loadingReport: "Building report…",
  duplicate: "Duplicate",
  buttons: {
    success: "Success",
    error: "Error",
    warning: "Warning",
    info: "Info",
    loading: "Loading",
    promise: "Promise",
    action: "With action",
    duplicate: "Duplicate",
  },
  actionDemo: {
    twoButtons: "Two buttons",
    reload: "Reload",
    later: "Later",
    reloaded: "Reloaded",
    laterToday: "Remind me later",
    asyncRetry: "Async retry",
    retry: "Retry",
    retrying: "Retrying upload…",
    retrySucceeded: "Upload recovered",
    timedAction: "Timed action",
    invitation: "Invitation sent",
    revoke: "Revoke",
    revoked: "Invitation revoked",
  },
  progressDemo: {
    manual: "Manual progress",
    upload: "Uploading photo…",
    uploaded: "Photo uploaded",
    promiseSuccess: "Promise success",
    promiseError: "Promise error",
    saveFailed: "Could not save",
    retryable: "The network request was rejected.",
    pause: "Pause",
    resume: "Resume",
    dismiss: "Dismiss",
    dismissAll: "Dismiss all",
    progressHint: "Progress updates, pause and resume use the caller id.",
  },
  behaviorDemo: {
    held: "Held mode",
    heldError: "Held error",
    quickAfter: "Quick after held",
    sticky: "Sticky info",
    duplicate: "Duplicate quick",
    dismissAll: "Dismiss all",
    listHint: "list keeps sticky toasts beside quick ones",
    queueHint: "queue waits until sticky toasts close",
    replaceHint: "replace always morphs the visible toast",
  },
  playground: {
    next: "Next toast",
    dismissAll: "Dismiss all",
    pause: "Pause",
    resume: "Resume",
    behavior: "Behavior",
    appearance: "Appearance",
    output: "Copy the look",
    copy: "Copy",
    copiedButton: "Copied",
    position: "Position",
    held: "Held",
    sound: "Sound",
    volume: "Volume",
    radius: "Corner radius",
    size: "Size",
    normal: "Normal",
    large: "Large",
    theme: "Theme",
    surface: "Surface",
    solid: "Solid",
    filled: "Filled",
    motion: "Motion",
    default: "Default",
    bouncy: "Bouncy",
    snappy: "Snappy",
    icon: "Success icon",
    check: "Check",
    heart: "Heart",
    colors: "Colors",
    background: "Background",
    text: "Text",
    success: "Success",
    error: "Error",
    warning: "Warning",
    info: "Info",
    onColor: "Text on color",
    presets: "Presets",
    brand: "Brand",
    warm: "Warm",
    midnight: "Midnight",
    reset: "Reset",
    noChanges: "/* No changes yet */",
    changesSaved: "Changes saved",
    upToDate: "Everything is up to date.",
    paymentFailed: "Payment failed",
    cardDeclined: "Your card was declined.",
    storageFull: "Storage almost full",
    updateAvailable: "Update available",
    reload: "Reload",
    later: "Later",
  },
};

type Copy = typeof en;

const ar: Copy = {
  copied: "تم نسخ الرابط",
  now: "الآن",
  archived: "تمت أرشفة المحادثة",
  chatName: "رسائل الترحيب بالمستخدمين بالألمانية",
  undo: "تراجع",
  restored: "تمت الاستعادة",
  exporting: "جارٍ تصدير المحادثة…",
  exported: `تم التصدير بصيغة ${ltr("Markdown")}`,
  exportFailed: "فشل التصدير",
  unreachable: `تعذّر الوصول إلى ${ltr("linear")}`,
  timedOut: `انتهت مهلة خادم ${ltr("MCP")}.`,
  memory: "تم تحديث الذاكرة",
  memoryHint: "يفضّل فتح طلبات الدمج كمسودات",
  couldntSend: "تعذّر الإرسال",
  checkConnection: "تحقّق من اتصالك بالإنترنت.",
  saving: "جارٍ الحفظ…",
  saved: "تم الحفظ",
  failed: "فشل",
  deleted: "تم حذف الرسالة",
  storage: "مساحة التخزين شبه ممتلئة",
  storageHint: "تبقّى 128 ميغابايت في مساحة العمل المشتركة.",
  updateAvailable: "يوجد تحديث",
  updateHint: `الإصدار ${ltr("Ding 0.0.10")} جاهز للتثبيت.`,
  loadingReport: "جارٍ إنشاء التقرير…",
  duplicate: "تكرار",
  buttons: {
    success: "نجاح",
    error: "خطأ",
    warning: "تحذير",
    info: "معلومة",
    loading: "تحميل",
    promise: "تحميل وعد",
    action: "مع إجراء",
    duplicate: "تكرار",
  },
  actionDemo: {
    twoButtons: "زرّان",
    reload: "إعادة التحميل",
    later: "لاحقًا",
    reloaded: "تمت إعادة التحميل",
    laterToday: "تذكير لاحقًا",
    asyncRetry: "إعادة غير متزامنة",
    retry: "إعادة المحاولة",
    retrying: "جارٍ إعادة رفع الملف…",
    retrySucceeded: "اكتمل الرفع",
    timedAction: "إجراء مؤقت",
    invitation: "تم إرسال الدعوة",
    revoke: "إلغاء",
    revoked: "تم إلغاء الدعوة",
  },
  progressDemo: {
    manual: "تقدّم يدوي",
    upload: "جارٍ رفع الصورة…",
    uploaded: "تم رفع الصورة",
    promiseSuccess: "وعد ناجح",
    promiseError: "وعد فاشل",
    saveFailed: "تعذّر الحفظ",
    retryable: "رفض الطلب بسبب الشبكة.",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    dismiss: "إغلاق",
    dismissAll: "إغلاق الكل",
    progressHint: "تستخدم تحديثات التقدّم والإيقاف والاستئناف معرّف الاستدعاء.",
  },
  behaviorDemo: {
    held: "وضع التثبيت",
    heldError: "خطأ مثبّت",
    quickAfter: "إشعار سريع بعده",
    sticky: "معلومة مثبّتة",
    duplicate: "تكرار سريع",
    dismissAll: "إغلاق الكل",
    listHint: "list يُبقي الإشعارات المثبّتة بجانب السريعة",
    queueHint: "queue ينتظر حتى تُغلق الإشعارات المثبّتة",
    replaceHint: "replace يحوّل الإشعار المرئي دائمًا",
  },
  playground: {
    next: "الإشعار التالي",
    dismissAll: "إغلاق الكل",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    behavior: "السلوك",
    appearance: "المظهر",
    output: "نسخ المظهر",
    copy: "نسخ",
    copiedButton: "تم النسخ",
    position: "الموضع",
    held: "التثبيت",
    sound: "الصوت",
    volume: "مستوى الصوت",
    radius: "نصف قطر الزاوية",
    size: "الحجم",
    normal: "عادي",
    large: "كبير",
    theme: "السمة",
    surface: "السطح",
    solid: "مصمت",
    filled: "ملوّن",
    motion: "الحركة",
    default: "افتراضي",
    bouncy: "مرن",
    snappy: "سريع",
    icon: "أيقونة النجاح",
    check: "علامة",
    heart: "قلب",
    colors: "الألوان",
    background: "الخلفية",
    text: "النص",
    success: "النجاح",
    error: "الخطأ",
    warning: "التحذير",
    info: "المعلومة",
    onColor: "النص على اللون",
    presets: "القوالب",
    brand: "العلامة",
    warm: "دافئ",
    midnight: "ليلي",
    reset: "إعادة ضبط",
    noChanges: "/* لا توجد تغييرات بعد */",
    changesSaved: "تم حفظ التغييرات",
    upToDate: "كل شيء محدث.",
    paymentFailed: "فشل الدفع",
    cardDeclined: "رُفضت بطاقتك.",
    storageFull: "مساحة التخزين شبه ممتلئة",
    updateAvailable: "يوجد تحديث",
    reload: "إعادة التحميل",
    later: "لاحقًا",
  },
};

const copy: Record<DemoLocale, Copy> = { en, ar };

export default function ToastDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];

  // Ding's store is intentionally global. A demo leaving the preview should not
  // bring its old notifications into the next variant or replay.
  useEffect(() => () => toast.dismiss(undefined, { immediate: true }), []);

  if (variant === "Playground") {
    return <PlaygroundDemo text={text} />;
  }
  if (variant === "Actions") {
    return <ActionsDemo text={text} autoplay={autoplay} />;
  }
  if (variant === "Progress") {
    return <ProgressDemo text={text} />;
  }
  if (variant === "Behavior") {
    return <BehaviorDemo text={text} />;
  }
  return <DefaultDemo text={text} autoplay={autoplay} />;
}

function ToastStage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-72 w-full max-w-xl [transform:translateZ(0)] items-center justify-center p-6">
      {children}
    </div>
  );
}

function patchRestored(text: Copy): ToastPatch {
  return {
    type: "success",
    title: text.restored,
    description: "",
    action: null,
    secondary: null,
    duration: 4000,
  };
}

function DefaultDemo({ text, autoplay }: { text: Copy; autoplay: boolean }) {
  // Play a few notifications so the morphing toast is visible without clicking.
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timers = [
      setTimeout(() => toast.success(text.copied), 400),
      setTimeout(() => {
        // The toast already follows the promise to success or error.
        void toast.promise(wait(1800), {
          loading: text.exporting,
          success: text.exported,
          error: text.exportFailed,
        });
      }, 1200),
      setTimeout(() => toast.info(text.memory, { description: text.memoryHint }), 2200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [autoplay, text]);

  return (
    <ToastStage>
      <div className="flex max-w-md flex-wrap justify-center gap-2">
        <Button onClick={() => toast.success(text.copied, { meta: text.now })}>
          {text.buttons.success}
        </Button>
        <Button
          onClick={() =>
            toast.error(text.couldntSend, { description: text.checkConnection })
          }
        >
          {text.buttons.error}
        </Button>
        <Button
          onClick={() => toast.warning(text.storage, { description: text.storageHint })}
        >
          {text.buttons.warning}
        </Button>
        <Button
          onClick={() =>
            toast.info(text.memory, {
              description: text.memoryHint,
              image: avatar,
            })
          }
        >
          {text.buttons.info}
        </Button>
        <Button onClick={() => toast.loading(text.loadingReport)}>
          {text.buttons.loading}
        </Button>
        <Button
          onClick={() => {
            void toast.promise(wait(1500), {
              loading: text.saving,
              success: text.saved,
              error: text.failed,
            });
          }}
        >
          {text.buttons.promise}
        </Button>
        <Button
          onClick={() =>
            toast.info(text.deleted, {
              action: {
                label: text.undo,
                onClick: () => patchRestored(text),
              },
            })
          }
        >
          {text.buttons.action}
        </Button>
        <Button
          onClick={() => {
            toast.success(text.copied);
            toast.success(text.copied);
          }}
        >
          {text.buttons.duplicate}
        </Button>
      </div>
      <Toaster />
    </ToastStage>
  );
}

function ActionsDemo({ text, autoplay }: { text: Copy; autoplay: boolean }) {
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timers = [
      setTimeout(() => toast.success(text.copied), 400),
      setTimeout(
        () =>
          toast.info(text.archived, {
            description: text.chatName,
            action: {
              label: text.undo,
              onClick: () => patchRestored(text),
            },
          }),
        1200,
      ),
      setTimeout(
        () => toast.error(text.unreachable, { description: text.timedOut }),
        2200,
      ),
    ];
    return () => timers.forEach(clearTimeout);
  }, [autoplay, text]);

  return (
    <ToastStage>
      <div className="flex max-w-md flex-wrap justify-center gap-2">
        <Button
          onClick={() =>
            toast.info(text.archived, {
              description: text.chatName,
              action: {
                label: text.undo,
                onClick: () => patchRestored(text),
              },
            })
          }
        >
          {text.buttons.action}
        </Button>
        <Button
          onClick={() =>
            toast.info(text.updateAvailable, {
              description: text.updateHint,
              action: {
                label: text.actionDemo.reload,
                onClick: () => ({
                  type: "success",
                  title: text.actionDemo.reloaded,
                  description: "",
                  action: null,
                  secondary: null,
                  duration: 4000,
                }),
              },
              secondary: {
                label: text.actionDemo.later,
                onClick: () => ({
                  title: text.actionDemo.laterToday,
                  description: "",
                  action: null,
                  secondary: null,
                  duration: 3000,
                }),
              },
            })
          }
        >
          {text.actionDemo.twoButtons}
        </Button>
        <Button
          onClick={() =>
            toast.error(text.unreachable, {
              description: text.timedOut,
              action: {
                label: text.actionDemo.retry,
                onClick: async () => {
                  void toast.promise(wait(1200), {
                    loading: text.actionDemo.retrying,
                    success: text.actionDemo.retrySucceeded,
                    error: text.failed,
                  });
                  await wait(300);
                },
              },
            })
          }
        >
          {text.actionDemo.asyncRetry}
        </Button>
        <Button
          onClick={() =>
            toast.success(text.actionDemo.invitation, {
              duration: 3500,
              action: {
                label: text.actionDemo.revoke,
                onClick: () => ({
                  type: "info",
                  title: text.actionDemo.revoked,
                  description: "",
                  action: null,
                  duration: 3000,
                }),
              },
            })
          }
        >
          {text.actionDemo.timedAction}
        </Button>
      </div>
      <Toaster />
    </ToastStage>
  );
}

function ProgressDemo({ text }: { text: Copy }) {
  const [activeId, setActiveId] = useState<string>();

  const manualProgress = async () => {
    const id = toast.loading(text.progressDemo.upload, { progress: 0 });
    setActiveId(id);
    for (const progress of [0.32, 0.68, 0.92]) {
      await wait(650);
      toast.update(id, { progress });
    }
    await wait(350);
    toast.update(id, {
      type: "success",
      title: text.progressDemo.uploaded,
      progress: null,
    });
  };

  return (
    <ToastStage>
      <div className="flex max-w-md flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => void manualProgress()}>
            {text.progressDemo.manual}
          </Button>
          <Button
            onClick={() => {
              void toast.promise(() => wait(1400), {
                loading: text.saving,
                success: () => text.saved,
                error: () => text.progressDemo.saveFailed,
              });
            }}
          >
            {text.progressDemo.promiseSuccess}
          </Button>
          <Button
            onClick={() => {
              void toast
                .promise(
                  wait(1400).then(() => {
                    throw new Error("offline");
                  }),
                  {
                    loading: text.saving,
                    success: text.saved,
                    error: (error) =>
                      `${text.progressDemo.saveFailed}: ${error instanceof Error ? error.message : text.failed}`,
                  },
                )
                .catch(() => {});
            }}
          >
            {text.progressDemo.promiseError}
          </Button>
          <Button onClick={() => activeId && toast.pause(activeId)}>
            {text.progressDemo.pause}
          </Button>
          <Button onClick={() => activeId && toast.resume(activeId)}>
            {text.progressDemo.resume}
          </Button>
          <Button onClick={() => activeId && toast.dismiss(activeId)}>
            {text.progressDemo.dismiss}
          </Button>
          <Button onClick={() => toast.dismiss()}>{text.progressDemo.dismissAll}</Button>
        </div>
        <p className="max-w-sm text-center text-xs text-muted-foreground">
          {text.progressDemo.progressHint}
        </p>
      </div>
      <Toaster />
    </ToastStage>
  );
}

function BehaviorDemo({ text }: { text: Copy }) {
  const [held, setHeld] = useState<HeldMode>("list");
  const hints: Record<HeldMode, string> = {
    list: text.behaviorDemo.listHint,
    queue: text.behaviorDemo.queueHint,
    replace: text.behaviorDemo.replaceHint,
  };

  return (
    <ToastStage>
      <div className="flex max-w-md flex-col items-center gap-3">
        <ControlRow label={text.behaviorDemo.held}>
          <Segmented
            label={text.behaviorDemo.held}
            options={heldModes.map((value) => ({ value, label: value }))}
            value={held}
            onValueChange={setHeld}
          />
        </ControlRow>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            onClick={() =>
              toast.error(text.couldntSend, { description: text.checkConnection })
            }
          >
            {text.behaviorDemo.heldError}
          </Button>
          <Button onClick={() => toast.success(text.copied)}>
            {text.behaviorDemo.quickAfter}
          </Button>
          <Button
            onClick={() =>
              toast.info(text.memory, { description: text.memoryHint, duration: 0 })
            }
          >
            {text.behaviorDemo.sticky}
          </Button>
          <Button
            onClick={() => {
              toast.success(text.copied);
              toast.success(text.copied);
            }}
          >
            {text.behaviorDemo.duplicate}
          </Button>
          <Button onClick={() => toast.dismiss()}>{text.behaviorDemo.dismissAll}</Button>
        </div>
        <p className="max-w-sm text-center text-xs text-muted-foreground">
          {hints[held]}
        </p>
      </div>
      <Toaster held={held} />
    </ToastStage>
  );
}

type ColorKey = "bg" | "fg" | "success" | "error" | "warning" | "info" | "on";
type SurfaceMode = "solid" | "filled";
type IconMode = "default" | "heart";
type SizeMode = "normal" | "large";

type PlaygroundLook = {
  position: Position;
  held: HeldMode;
  sound: boolean;
  volume: number;
  radius: number;
  size: SizeMode;
  theme: Theme;
  surface: SurfaceMode;
  motion: MotionPreset;
  icon: IconMode;
  colors: Partial<Record<ColorKey, string>>;
};

const baseLook: PlaygroundLook = {
  position: "top-center",
  held: "replace",
  sound: false,
  volume: 0.5,
  radius: 16,
  size: "normal",
  theme: "system",
  surface: "solid",
  motion: "default",
  icon: "default",
  colors: {},
};

const lightColors: Record<Exclude<ColorKey, "on">, string> = {
  bg: "#ffffff",
  fg: "#191919",
  success: "#00804a",
  error: "#d92b2a",
  warning: "#b4540a",
  info: "#1f63e6",
};
const darkColors: Record<Exclude<ColorKey, "on">, string> = {
  bg: "#191919",
  fg: "#ededed",
  success: "#14e085",
  error: "#ff5c5a",
  warning: "#f58e3a",
  info: "#4489ff",
};
const fillColors: Record<ToastType, string> = {
  success: "#15803d",
  error: "#dc2626",
  warning: "#b45309",
  info: "#1d4ed8",
  loading: "#374151",
};

function cssForLook(look: PlaygroundLook, selector: string) {
  const lines: Array<string> = [];
  if (look.radius !== 16) {
    lines.push(`--tst-radius: ${look.radius}px;`);
  }
  if (look.size !== "normal") {
    lines.push("--tst-size: 56px;", "--tst-pad: 24px;", "font-size: 16px;");
  }
  for (const [key, value] of Object.entries(look.colors)) {
    if (key !== "on" && value) {
      lines.push(`--tst-${key}: ${value};`);
    }
  }

  const blocks: Array<string> = [];
  if (lines.length) {
    blocks.push(`:root ${selector} {\n  ${lines.join("\n  ")}\n}`);
  }
  if (look.surface === "filled") {
    const on = look.colors.on ?? "#fff";
    for (const type of toastTypes) {
      const fill =
        type !== "loading" ? (look.colors[type] ?? fillColors[type]) : fillColors[type];
      blocks.push(
        `${selector} .tst[data-type=${type}] { --fill: ${fill}; --on: ${on}; --c: ${on}; }`,
      );
    }
  }
  return blocks.join("\n");
}

function configForLook(look: PlaygroundLook) {
  const lines: Array<string> = [];
  if (look.position !== "bottom-right") {
    lines.push(`position: '${look.position}'`);
  }
  if (look.theme !== "system") {
    lines.push(`theme: '${look.theme}'`);
  }
  if (look.held !== "list") {
    lines.push(`held: '${look.held}'`);
  }
  if (look.sound) {
    lines.push("sound: true", `volume: ${look.volume}`);
  }
  if (look.motion !== "default") {
    const spring = motionSprings[look.motion];
    lines.push(
      `springs: { enter: { stiffness: ${spring.enter?.stiffness}, damping: ${spring.enter?.damping} }, morph: { stiffness: ${spring.morph?.stiffness}, damping: ${spring.morph?.damping} } }`,
    );
  }
  if (look.icon === "heart") {
    lines.push(
      `icons: { success: ['${heartIcons.success?.[0]}', '${heartIcons.success?.[1]}'] }`,
    );
  }
  return lines.length ? `toast.configure({\n  ${lines.join(",\n  ")},\n});` : "";
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-xl bg-tint-soft px-2 py-1.5 text-xs">
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="size-6 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </label>
  );
}

function PlaygroundDemo({ text }: { text: Copy }) {
  const pg = text.playground;
  const [look, setLook] = useState<PlaygroundLook>(baseLook);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const setLookPart = (part: Partial<PlaygroundLook>) =>
    setLook((current) => ({
      ...current,
      ...part,
      colors: part.colors ?? current.colors,
    }));

  const springs = motionSprings[look.motion];
  const icons = look.icon === "heart" ? heartIcons : defaultIcons;
  const scopedCss = cssForLook(look, ".uilab-toast-playground .tst-viewport");
  const output = useMemo(() => {
    const css = cssForLook(look, ".tst-viewport");
    const config = configForLook(look);
    return (
      [css && `/* styles.css */\n${css}`, config && `// once, at startup\n${config}`]
        .filter(Boolean)
        .join("\n\n") || pg.noChanges
    );
  }, [look, pg.noChanges]);

  const samples: Array<[ToastType, string, ToastOptions]> = [
    [
      "success",
      pg.changesSaved,
      {
        description: pg.upToDate,
        meta: text.now,
        action: {
          label: text.undo,
          onClick: () => ({ title: text.restored, action: null }),
        },
      },
    ],
    ["error", pg.paymentFailed, { description: pg.cardDeclined }],
    ["warning", pg.storageFull, { progress: 0.82 }],
    [
      "info",
      pg.updateAvailable,
      {
        image: avatar,
        action: {
          label: pg.reload,
          onClick: () => ({
            type: "success",
            title: text.actionDemo.reloaded,
            action: null,
            secondary: null,
          }),
        },
        secondary: {
          label: pg.later,
          onClick: () => ({
            title: text.actionDemo.laterToday,
            action: null,
            secondary: null,
          }),
        },
      },
    ],
  ];

  const showSample = () => {
    const [type, title, options] = samples[sampleIndex];
    toast.show(type, title, {
      id: "uilab-toast-playground",
      duration: 0,
      ...options,
    });
    setSampleIndex((index) => (index + 1) % samples.length);
  };

  const applyPreset = (preset: "brand" | "warm" | "midnight") => {
    if (preset === "brand") {
      setLookPart({
        theme: "system",
        radius: 8,
        colors: {
          bg: "#1e3a8a",
          fg: "#ffffff",
          success: "#4ade80",
          error: "#fca5a5",
          warning: "#fcd34d",
          info: "#93c5fd",
        },
      });
    } else if (preset === "warm") {
      setLookPart({
        theme: "system",
        radius: 12,
        colors: {
          bg: "#fff7ed",
          fg: "#431407",
          success: "#15803d",
          error: "#c2410c",
          warning: "#b45309",
          info: "#1d4ed8",
        },
      });
    } else {
      setLookPart({
        theme: "dark",
        radius: 16,
        colors: {
          bg: "#0b1220",
          fg: "#e5edff",
          success: "#34d399",
          error: "#f87171",
          warning: "#fbbf24",
          info: "#38bdf8",
        },
      });
    }
  };

  const copyOutput = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard permission is not essential to the playground.
    }
  };

  const inputTheme = look.theme === "dark" ? darkColors : lightColors;
  const colorFields: Array<[Exclude<ColorKey, "on">, string]> = [
    ["bg", pg.background],
    ["fg", pg.text],
    ["success", pg.success],
    ["error", pg.error],
    ["warning", pg.warning],
    ["info", pg.info],
  ];

  return (
    <div className="uilab-toast-playground relative w-full max-w-4xl">
      <style>{scopedCss}</style>
      <Shell className="max-w-4xl">
        <div className="grid gap-1.5 @md:grid-cols-2">
          <div className="flex flex-wrap items-center gap-2 px-1 @md:col-span-2">
            <Button variant="primary" onClick={showSample}>
              {pg.next}
            </Button>
            <Button onClick={() => toast.pause()}>{pg.pause}</Button>
            <Button onClick={() => toast.resume()}>{pg.resume}</Button>
            <Button onClick={() => toast.dismiss()}>{pg.dismissAll}</Button>
          </div>
          <Panel className="relative h-52 [transform:translateZ(0)] overflow-hidden @md:col-span-2">
            <Toaster
              position={look.position}
              theme={look.theme}
              held={look.held}
              sound={look.sound}
              volume={look.volume}
              springs={springs}
              icons={icons}
            />
          </Panel>
          <Panel className="flex flex-col gap-4 self-start p-4">
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                {pg.behavior}
              </h3>
              <div className="grid gap-3">
                <Select
                  label={pg.position}
                  value={look.position}
                  onValueChange={(value) => {
                    if (isPosition(value)) {
                      setLookPart({ position: value });
                    }
                  }}
                  options={positions.map((value) => ({ value, label: value }))}
                />
                <ControlRow label={pg.held}>
                  <Segmented
                    label={pg.held}
                    options={heldModes.map((value) => ({ value, label: value }))}
                    value={look.held}
                    onValueChange={(held) => setLookPart({ held })}
                  />
                </ControlRow>
                <Switch
                  label={pg.sound}
                  checked={look.sound}
                  onCheckedChange={(sound) => setLookPart({ sound })}
                />
                <Slider
                  label={pg.volume}
                  value={look.volume}
                  defaultValue={baseLook.volume}
                  onValueChange={(volume) => setLookPart({ volume })}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(value) => value.toFixed(2)}
                  disabled={!look.sound}
                />
              </div>
            </div>
          </Panel>

          <Panel className="flex flex-col gap-4 self-start p-4">
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                {pg.appearance}
              </h3>
              <div className="grid gap-3">
                <Slider
                  label={pg.radius}
                  value={look.radius}
                  defaultValue={baseLook.radius}
                  onValueChange={(radius) => setLookPart({ radius })}
                  min={0}
                  max={28}
                  step={1}
                  format={(value) => `${value} px`}
                />
                <ControlRow label={pg.size}>
                  <Segmented
                    label={pg.size}
                    options={[
                      { value: "normal" as const, label: pg.normal },
                      { value: "large" as const, label: pg.large },
                    ]}
                    value={look.size}
                    onValueChange={(size) => setLookPart({ size })}
                  />
                </ControlRow>
                <ControlRow label={pg.theme}>
                  <Segmented
                    label={pg.theme}
                    options={[
                      { value: "system" as const, label: "system" },
                      { value: "light" as const, label: "light" },
                      { value: "dark" as const, label: "dark" },
                    ]}
                    value={look.theme}
                    onValueChange={(theme) => setLookPart({ theme })}
                  />
                </ControlRow>
                <ControlRow label={pg.surface}>
                  <Segmented
                    label={pg.surface}
                    options={[
                      { value: "solid" as const, label: pg.solid },
                      { value: "filled" as const, label: pg.filled },
                    ]}
                    value={look.surface}
                    onValueChange={(surface) => setLookPart({ surface })}
                  />
                </ControlRow>
                <ControlRow label={pg.motion}>
                  <Segmented
                    label={pg.motion}
                    options={[
                      { value: "default" as const, label: pg.default },
                      { value: "soft" as const, label: pg.bouncy },
                      { value: "snappy" as const, label: pg.snappy },
                    ]}
                    value={look.motion}
                    onValueChange={(motion) => setLookPart({ motion })}
                  />
                </ControlRow>
                <ControlRow label={pg.icon}>
                  <Segmented
                    label={pg.icon}
                    options={[
                      { value: "default" as const, label: pg.check },
                      { value: "heart" as const, label: pg.heart },
                    ]}
                    value={look.icon}
                    onValueChange={(icon) => setLookPart({ icon })}
                  />
                </ControlRow>
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                {pg.presets}
              </h3>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setLook(baseLook)}>
                  {pg.reset}
                </Button>
                <Button size="sm" onClick={() => applyPreset("brand")}>
                  {pg.brand}
                </Button>
                <Button size="sm" onClick={() => applyPreset("warm")}>
                  {pg.warm}
                </Button>
                <Button size="sm" onClick={() => applyPreset("midnight")}>
                  {pg.midnight}
                </Button>
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">
                {pg.colors}
              </h3>
              <div className="grid gap-1.5 @sm:grid-cols-2">
                {colorFields.map(([key, label]) => (
                  <ColorField
                    key={key}
                    label={label}
                    value={look.colors[key] ?? inputTheme[key]}
                    onChange={(value) =>
                      setLookPart({ colors: { ...look.colors, [key]: value } })
                    }
                  />
                ))}
                {look.surface === "filled" && (
                  <ColorField
                    label={pg.onColor}
                    value={look.colors.on ?? "#ffffff"}
                    onChange={(value) =>
                      setLookPart({ colors: { ...look.colors, on: value } })
                    }
                  />
                )}
              </div>
            </div>
          </Panel>

          <Panel className="p-4 @md:col-span-2">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{pg.output}</h3>
              <Button size="sm" onClick={() => void copyOutput()}>
                {copied ? pg.copiedButton : pg.copy}
              </Button>
            </div>
            <Inset className="overflow-x-auto p-3" dir="ltr">
              <pre className="min-w-max text-left font-mono text-xs whitespace-pre">
                {output}
              </pre>
            </Inset>
          </Panel>
        </div>
      </Shell>
    </div>
  );
}

function ControlRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}
