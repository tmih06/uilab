"use client";

import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label,
  className,
}: {
  value: string;
  /** Visible name of what is copied; without it the button is the icon alone. */
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      aria-label={
        copied ? "Copied" : label ? `Copy ${label.toLowerCase()}` : "Copy to clipboard"
      }
      onClick={() => {
        navigator.clipboard.writeText(value).then(
          () => setCopied(true),
          () => {
            // Clipboard access can be denied; the button simply stays uncopied.
          },
        );
      }}
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-ui-out hover:bg-foreground/[0.07] hover:text-foreground active:scale-[0.97]",
        label &&
          "h-8 w-auto gap-1.5 bg-foreground/[0.05] px-3 text-[0.8125rem] font-medium",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "check" : "copy"}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          {copied ? (
            <Check className="size-3.5 text-positive" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
      {label}
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}
