"use client";

import { useEffect } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { Toaster, toast } from "@/components/ui/toast";

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Keeps a Latin name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

const copy: Record<
  DemoLocale,
  {
    copied: string;
    archived: string;
    chatName: string;
    undo: string;
    restored: string;
    exporting: string;
    exported: string;
    exportFailed: string;
    unreachable: string;
    timedOut: string;
    memory: string;
    memoryHint: string;
    couldntSend: string;
    checkConnection: string;
    saving: string;
    saved: string;
    failed: string;
    deleted: string;
    buttons: { success: string; error: string; promise: string; action: string };
  }
> = {
  en: {
    copied: "Link copied",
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
    buttons: {
      success: "Success",
      error: "Error",
      promise: "Promise",
      action: "With action",
    },
  },
  ar: {
    copied: "تم نسخ الرابط",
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
    buttons: { success: "نجاح", error: "خطأ", promise: "تحميل", action: "مع إجراء" },
  },
};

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
  const actions = variant === "Actions";

  // Play a few notifications so the morphing toast is visible without clicking.
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timers = [
      setTimeout(() => toast.success(text.copied), 400),
      setTimeout(() => {
        if (actions) {
          toast.info(text.archived, {
            description: text.chatName,
            action: {
              label: text.undo,
              onClick: () => ({
                type: "success",
                title: text.restored,
                description: undefined,
                action: null,
                duration: 4000,
              }),
            },
          });
        } else {
          // The toast already follows the promise to success or error.
          void toast.promise(wait(1800), {
            loading: text.exporting,
            success: text.exported,
            error: text.exportFailed,
          });
        }
      }, 1200),
      setTimeout(
        () =>
          actions
            ? toast.error(text.unreachable, { description: text.timedOut })
            : toast.info(text.memory, { description: text.memoryHint }),
        2200,
      ),
    ];
    return () => timers.forEach(clearTimeout);
  }, [autoplay, actions, text]);

  return (
    <div className="relative flex min-h-80 w-full max-w-xl [transform:translateZ(0)] items-start justify-center pt-6">
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => toast.success(text.copied)}>{text.buttons.success}</Button>
        <Button
          onClick={() =>
            actions
              ? toast.error(text.unreachable, { description: text.timedOut })
              : toast.error(text.couldntSend, { description: text.checkConnection })
          }
        >
          {text.buttons.error}
        </Button>
        <Button
          onClick={() => {
            // The toast already follows the promise to success or error.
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
            toast.info(actions ? text.archived : text.deleted, {
              description: actions ? text.chatName : undefined,
              action: {
                label: text.undo,
                onClick: () => ({
                  type: "success",
                  title: text.restored,
                  description: undefined,
                  action: null,
                  duration: 4000,
                }),
              },
            })
          }
        >
          {text.buttons.action}
        </Button>
      </div>
      <Toaster />
    </div>
  );
}
