import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Toaster, toast } from "@/components/ui/toast";

// Once, near the root of the app:
<Toaster />

// Anywhere:
toast.success("Link copied");
toast.error("Couldn't send", { description: "Check your connection." });
toast.info("Chat archived", { action: { label: "Undo", onClick: restore } });
toast.promise(exportChat(), {
  loading: "Exporting…",
  success: "Exported to Markdown",
  error: "Export failed",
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
      name: "toast.success(title, options?)",
      type: "(title: string, options?: ToastOptions) => string",
      description:
        "Shows a toast and returns its caller id. Also .error, .warning, .info, .loading, .promise, .update and .dismiss.",
    },
  ],
  types: `type ToastOptions = {
  id?: string;           // reuse an id so repeated calls stay one caller
  description?: string;
  action?: { label: string; onClick: () => void | ToastPatch };
  secondary?: { label: string; onClick: () => void | ToastPatch };
  duration?: number;     // ms; 0 stays until dismissed
  progress?: number;     // 0 to 1
  meta?: string;
  image?: string;
};`,
};
