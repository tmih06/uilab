import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Toaster, toast } from "@/components/ui/toast";

// Once, near the root of the app:
<Toaster position="bottom-right" held="list" sound={false} />

// Anywhere:
toast.success("Link copied");
toast.error("Couldn't send", { description: "Check your connection." });
toast.info("Chat archived", {
  action: { label: "Undo", onClick: restore },
  secondary: { label: "Later", onClick: snooze },
});

const id = toast.loading("Uploading…", { progress: 0 });
toast.update(id, { progress: 0.5 });
toast.update(id, { type: "success", title: "Uploaded", progress: null });
toast.dismiss(id);

void toast.promise(exportChat(), {
  loading: "Exporting…",
  success: "Exported to Markdown",
  error: (error) => \`Export failed: \${error instanceof Error ? error.message : "Unknown error"}\`,
});`,
  props: [
    {
      name: "position",
      type: '"top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"',
      default: '"bottom-right"',
      description: "Toaster. Where notifications sit in the viewport.",
    },
    {
      name: "theme",
      type: '"system" | "light" | "dark"',
      default: '"system"',
      description: "Toaster. The color scheme ding uses for its motion and contrast.",
    },
    {
      name: "labels",
      type: "Partial<ToasterLabels>",
      description:
        "Toaster. Accessible names for the notifications region and dismiss button, for translating.",
    },
    {
      name: "nonce",
      type: "string",
      description:
        "Toaster. Content Security Policy nonce for ding's injected stylesheet.",
    },
    {
      name: "held",
      type: '"list" | "queue" | "replace"',
      default: '"list"',
      description:
        "Toaster. Whether a sticky toast stays beside new toasts, makes them queue, or is replaced by them.",
    },
    {
      name: "sound",
      type: "boolean | ((type: ToastType) => void)",
      default: "false",
      description: "Toaster. Ding's soft status sounds, or a custom player.",
    },
    {
      name: "volume",
      type: "number",
      default: "0.5",
      description: "Toaster. Built-in sound volume from 0 to 1.",
    },
    {
      name: "springs",
      type: "SpringSettings",
      description: "Toaster. Spring tuning for enter, morph and stack movement.",
    },
    {
      name: "icons",
      type: "ToastIcons",
      description:
        "Toaster. Replacement status icons as SVG path strings on a 24×24 grid.",
    },
    {
      name: "toast.success(title, options?)",
      type: "(title: string, options?: ToastOptions) => string",
      description:
        "Shows a toast and returns its caller id. Also .show, .error, .warning, .info, .loading and .promise.",
    },
    {
      name: "toast.update(callerId, patch)",
      type: "(callerId: string, patch: ToastPatch) => void",
      description:
        "Morphs an existing toast in place. Progress-only updates do not make a sound or announcement.",
    },
    {
      name: "toast.dismiss(id?)",
      type: "(id?: string, opts?: { immediate?: boolean }) => void",
      description:
        "Dismisses one caller id or every toast. pause/resume use a visible toast id; omitting them pauses or resumes all.",
    },
    {
      name: "toast.act(id, which?)",
      type: '(id: string, which?: "action" | "secondary") => void',
      description:
        "Runs an action programmatically. close(id) closes the visible physical slot; custom renderers use the item id.",
    },
  ],
  types: `type ToastOptions = {
  id?: string;           // reuse a caller id so repeated calls stay one owner
  description?: string;
  action?: ToastAction;
  secondary?: ToastAction;
  meta?: string;          // small trailing text, such as "now"
  image?: string;         // round avatar or thumbnail replacing the status icon
  duration?: number;      // ms; 0 stays until dismissed
  progress?: number;      // 0 to 1
  className?: string;     // extra class on .tst, styled as .tst.your-class
};

type ToastAction = {
  label: string;
  // A synchronous patch morphs in place; void or an async result closes immediately.
  onClick: () => void | ToastPatch | Promise<void | ToastPatch>;
};

type ToastPatch = {
  title?: string;
  description?: string;
  type?: "success" | "error" | "warning" | "info" | "loading";
  duration?: number;
  progress?: number | null;   // null removes the bar
  action?: ToastAction | null;
  secondary?: ToastAction | null;
  meta?: string | null;
  image?: string | null;
  className?: string | null;
};

type SpringSettings = {
  enter?: { stiffness?: number; damping?: number; mass?: number };
  morph?: { stiffness?: number; damping?: number; mass?: number };
  stack?: { stiffness?: number; damping?: number; mass?: number };
};

type ToastType = "success" | "error" | "warning" | "info" | "loading";
type ToastIcons = Partial<Record<ToastType, string[]>>;

// toast.subscribe(listener) watches ToasterState; toast.getState() reads it once.
// Repeating the same quick toast adds a counter. Hover, focus and a hidden tab
// pause countdowns; Escape and Alt+T are built in, and reduced motion is honored.`,
};
