// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { CheckCircle, CircleNotch, Info, WarningCircle, X } from "@phosphor-icons/react";
import {
  toast as sdkToast,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import { IconButton } from "@/components/ui/action-button";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";
import { floating } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type ToastTone = "default" | "success" | "error" | "loading";

export type ToastData = {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
  /** ms before it closes on its own; loading toasts wait to be updated. */
  duration: number;
  dismissing?: boolean;
};

type ToastOptions = Partial<Omit<ToastData, "title" | "tone" | "dismissing">>;

function optionsFor(tone: ToastTone, fallback: number, options: ToastOptions = {}) {
  const { action, duration, ...rest } = options;
  return {
    ...rest,
    type: tone,
    duration: duration ?? fallback,
    action: action
      ? {
          label: action.label,
          onAction: () => action.onClick(),
          dismiss: true,
        }
      : undefined,
  } as const;
}

/** Shows a toast. Pass `id` to update an existing one in place. */
export const toast = Object.assign(
  (title: React.ReactNode, options?: ToastOptions) =>
    sdkToast(title, optionsFor("default", 4000, options)),
  {
    success: (title: React.ReactNode, options?: ToastOptions) =>
      sdkToast.success(title, optionsFor("success", 4000, options)),
    error: (title: React.ReactNode, options?: ToastOptions) =>
      sdkToast.error(title, optionsFor("error", 6000, options)),
    loading: (title: React.ReactNode, options?: ToastOptions) =>
      sdkToast.loading(title, optionsFor("loading", Infinity, options)),
    /** A loading toast that turns into success or error when the promise settles. */
    promise<T>(
      promise: Promise<T>,
      messages: {
        loading: React.ReactNode;
        success: React.ReactNode;
        error: React.ReactNode;
      },
    ) {
      sdkToast.promise(promise, {
        loading: { title: messages.loading, type: "loading", duration: Infinity },
        success: () => ({ title: messages.success, type: "success", duration: 4000 }),
        error: () => ({ title: messages.error, type: "error", duration: 6000 }),
      });
      return promise;
    },
    dismiss: (id: string) => sdkToast.dismiss(id),
  },
);

const tones: Record<ToastTone, { icon: typeof Info; className: string }> = {
  default: { icon: Info, className: "text-muted-foreground" },
  success: { icon: CheckCircle, className: "text-positive" },
  error: { icon: WarningCircle, className: "text-negative" },
  loading: {
    icon: CircleNotch,
    className: "animate-spin text-brand motion-reduce:animate-none",
  },
};

export type ToasterLabels = {
  /** Name of the notifications region. */
  region: string;
  /** Announced for a toast whose title isn't plain text. */
  fallback: string;
  dismiss: string;
};

const defaultLabels: ToasterLabels = {
  region: "Notifications",
  fallback: "Notification",
  dismiss: "Dismiss",
};

export type ToasterProps = {
  /** Toasts visible in the collapsed stack; older ones wait behind. */
  visible?: number;
  /** `bottom-end` is the bottom right, or the bottom left under dir="rtl". */
  position?: "bottom-end" | "bottom-right" | "bottom-center";
  /** UI strings, for translating. */
  labels?: Partial<ToasterLabels>;
  className?: string;
};

/** Mount once near the root. Toasts stack, fan out on hover and pause while you read. */
export function Toaster({
  visible = 3,
  position = "bottom-end",
  labels: labelOverrides,
  className,
}: ToasterProps) {
  const labels = useLabels("toast-stack", defaultLabels, labelOverrides);
  const align = position === "bottom-center" ? "center" : "end";
  const regionStyle = (state: { expanded: boolean }): React.CSSProperties => {
    const style: React.CSSProperties = {
      height: state.expanded
        ? "calc(var(--toast-stack-height) + (var(--toast-count) - 1) * 8px)"
        : "var(--toast-front-height)",
    };
    if (position === "bottom-right") {
      // bottom-right is physical, unlike logical bottom-end.
      style.right = 16;
      style.left = "auto";
    }
    return style;
  };

  return (
    <ToastRegion
      aria-label={labels.region}
      side="bottom"
      align={align}
      maxVisible={visible}
      className={cn(
        "z-[60] w-[min(22rem,calc(100vw-2rem))] transition-[height] duration-[400ms] ease-ui-out motion-reduce:transition-none",
        className,
      )}
      style={regionStyle}
    >
      {(data) => {
        const tone: ToastTone =
          data.type === "success" || data.type === "error" || data.type === "loading"
            ? data.type
            : "default";
        const { icon: ToneIcon, className: toneClass } = tones[tone] ?? tones.default;
        return (
          <Toast
            className={cn(
              "absolute inset-x-0 bottom-0 touch-none overflow-hidden select-none data-ending-style:opacity-0 data-starting-style:[transform:translateY(100%)] data-starting-style:opacity-0 data-swiping:transition-none",
            )}
            style={(state) => ({
              zIndex: `calc(100 - ${state.index})`,
              height:
                state.expanded || state.front
                  ? "var(--toast-height)"
                  : "var(--toast-front-height)",
              translate: `var(--toast-swipe-x, 0px) calc(${
                state.expanded
                  ? "-1 * (var(--toast-offset) + var(--toast-index) * 8px)"
                  : "var(--toast-index) * -10px"
              } + var(--toast-swipe-y, 0px))`,
              scale: state.expanded ? 1 : `calc(1 - ${state.index} * 0.05)`,
              transformOrigin: "50% 100%",
              transition: `translate 400ms ${CSS_EASE_OUT}, scale 400ms ${CSS_EASE_OUT}, opacity ${state.leaving ? 150 : 250}ms ${CSS_EASE_OUT}, height 400ms ${CSS_EASE_OUT}, transform 400ms ${CSS_EASE_OUT}`,
            })}
          >
            <div className={cn("group flex items-start gap-3 rounded-2xl p-3", floating)}>
              <ToneIcon
                weight={tone === "loading" ? "bold" : "fill"}
                aria-hidden="true"
                className={cn("mt-0.5 size-4 shrink-0", toneClass)}
              />
              <div className="min-w-0 flex-1 transition-opacity duration-150">
                <ToastTitle className="text-sm font-medium" />
                <ToastDescription className="mt-0.5 text-[0.8125rem] text-muted-foreground" />
              </div>
              {data.action && (
                <ToastAction className="-my-1 inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-(image:--button-secondary) px-3 text-[0.8125rem] font-medium whitespace-nowrap text-foreground transition-[background-color,scale] duration-150 hover:bg-(image:--button-secondary-hover) active:scale-[0.97]" />
              )}
              <ToastClose
                render={
                  <IconButton
                    icon={X}
                    iconWeight="bold"
                    label={labels.dismiss}
                    className="pointer-events-none -my-1.5 -me-1.5 size-7 opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                  />
                }
              />
            </div>
          </Toast>
        );
      }}
    </ToastRegion>
  );
}
