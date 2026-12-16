// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowClockwise,
  File,
  FileCode,
  FilePdf,
  FileText,
  Table,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { IconButton, Pressable } from "@/components/ui/action-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { enter, exit, spring } from "@/lib/motion-tokens";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { cn } from "@/lib/utils";

export type AttachmentStatus = "uploading" | "ready" | "failed";

export type Attachment = {
  id: string;
  name: string;
  /** Bytes. */
  size: number;
  /** MIME type, e.g. "image/png" or "application/pdf". */
  type: string;
  /** Image URL or object URL; images without it show as file tiles. */
  src?: string;
  /** Alt text for images. Defaults to the file name. */
  alt?: string;
  status?: AttachmentStatus;
  /** Upload progress 0–1 while uploading. */
  progress?: number;
  error?: string;
};

export type AttachmentPreviewSkeletonOptions = {
  /** Number of attachment placeholders before the real cardinality is known. */
  count?: number;
};

export type AttachmentPreviewProps = {
  /** Pass null while the first payload is loading. */
  data: Array<Attachment> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: AttachmentPreviewSkeletonOptions;
  onRemove?: (attachment: Attachment) => void;
  onRetry?: (attachment: Attachment) => void;
  /** Called with the attachment shown in the enlarged view, or null when it closes. */
  onOpen?: (attachment: Attachment | null) => void;
  /** UI strings, for translating. */
  labels?: Partial<AttachmentPreviewLabels>;
  className?: string;
};

export type AttachmentPreviewLabels = {
  /** Screen-reader announcement while the payload is loading. */
  loading: string;
  /** Screen-reader name of the list. */
  attachments: string;
  remove: (name: string) => string;
  open: (name: string) => string;
  /** Screen-reader name of a progress bar. */
  uploading: (name: string) => string;
  /** Upload progress under a file name; size comes formatted. */
  progress: (percent: number, size: string) => string;
  uploadFailed: string;
  retry: string;
  closePreview: string;
  /** Announced while files upload. */
  uploadingStatus: (count: number) => string;
  /** Announced when uploads fail. */
  failedStatus: (count: number) => string;
};

const defaultLabels: AttachmentPreviewLabels = {
  loading: "Loading attachments",
  attachments: "Attachments",
  remove: (name) => `Remove ${name}`,
  open: (name) => `Open ${name}`,
  uploading: (name) => `Uploading ${name}`,
  progress: (percent, size) => `${percent}% of ${size}`,
  uploadFailed: "Upload failed",
  retry: "Retry",
  closePreview: "Close preview",
  uploadingStatus: (count) => `Uploading ${count} file${count > 1 ? "s" : ""}`,
  failedStatus: (count) => `${count} upload${count > 1 ? "s" : ""} failed`,
};

const Labels = createContext(defaultLabels);

export const formatBytes = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1024 ** 2
      ? `${(n / 1024).toFixed(0)} KB`
      : `${(n / 1024 ** 2).toFixed(1)} MB`;

const isImage = (a: Attachment) => a.type.startsWith("image/") && !!a.src;

function FileGlyph({ type, className }: { type: string; className: string }) {
  const props = { weight: "fill" as const, className, "aria-hidden": true };
  if (type === "application/pdf") {
    return <FilePdf {...props} />;
  }
  if (/csv|spreadsheet|excel/.test(type)) {
    return <Table {...props} />;
  }
  if (/json|javascript|typescript|x-python|html|css/.test(type)) {
    return <FileCode {...props} />;
  }
  if (type.startsWith("text/")) {
    return <FileText {...props} />;
  }
  return <File {...props} />;
}

const extension = (name: string) => name.split(".").pop()?.toUpperCase() ?? "";

export function AttachmentPreview({
  data,
  loading = false,
  skeleton,
  ...props
}: AttachmentPreviewProps) {
  const scaffoldLabels = useLabels("attachment-preview", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <AttachmentPreviewLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <AttachmentPreviewSkeleton {...props} skeleton={skeleton} />;
  }
  return <AttachmentPreviewLoaded {...props} data={data} />;
}

function AttachmentPreviewSkeleton({
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<AttachmentPreviewProps, "data" | "loading">) {
  const labels = useLabels("attachment-preview", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? 3;

  return (
    <SkeletonGroup label={labels.loading} className={cn("w-full", className)}>
      <ul className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            {i === 0 ? (
              <Skeleton className="size-20 rounded-2xl" />
            ) : (
              <div className="flex h-20 w-56 items-center gap-3 rounded-2xl bg-tint px-3">
                <Skeleton className="size-10 shrink-0 rounded-xl" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2.5 w-1/2" style={{ animationDelay: "120ms" }} />
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </SkeletonGroup>
  );
}

function AttachmentPreviewLoaded({
  data,
  onRemove,
  onRetry,
  onOpen,
  labels: labelOverrides,
  className,
}: Omit<AttachmentPreviewProps, "data" | "loading" | "skeleton"> & {
  data: Array<Attachment>;
}) {
  const labels = useLabels("attachment-preview", defaultLabels, labelOverrides);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = data.find((a) => a.id === openId && isImage(a)) ?? null;
  const uploading = data.filter((a) => a.status === "uploading").length;
  const failed = data.filter((a) => a.status === "failed").length;

  const open = (a: Attachment | null) => {
    setOpenId(a?.id ?? null);
    onOpen?.(a);
  };

  return (
    <Labels.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <div className={cn("w-full", className)}>
          <ul aria-label={labels.attachments} className="flex flex-wrap gap-2">
            <AnimatePresence initial={false} mode="popLayout">
              {data.map((a) => (
                <motion.li
                  key={a.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1, transition: enter }}
                  exit={{ opacity: 0, scale: 0.95, transition: exit }}
                  transition={{ layout: spring }}
                  className="group relative"
                >
                  {isImage(a) ? (
                    <ImageTile attachment={a} onOpen={() => open(a)} />
                  ) : (
                    <FileTile attachment={a} onRetry={onRetry} />
                  )}
                  {onRemove && (
                    <IconButton
                      icon={X}
                      iconWeight="bold"
                      label={labels.remove(a.name)}
                      onClick={() => onRemove(a)}
                      className="pointer-events-none absolute -end-1.5 -top-1.5 size-6 bg-surface-raised text-foreground opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-surface-raised [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                    />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <p role="status" aria-live="polite" className="sr-only">
            {uploading
              ? labels.uploadingStatus(uploading)
              : failed
                ? labels.failedStatus(failed)
                : ""}
          </p>
        </div>
        <Lightbox attachment={opened} onClose={() => open(null)} />
      </MotionConfig>
    </Labels.Provider>
  );
}

function ImageTile({
  attachment: a,
  onOpen,
}: {
  attachment: Attachment;
  onOpen: () => void;
}) {
  const labels = useContext(Labels);
  return (
    <Pressable
      onClick={onOpen}
      aria-label={labels.open(a.name)}
      className="relative block size-20 overflow-hidden rounded-2xl bg-tint"
    >
      <img
        src={a.src}
        alt={a.alt ?? a.name}
        width={80}
        height={80}
        className="size-full object-cover"
      />
      {a.status === "uploading" && (
        <span className="absolute inset-x-2 bottom-2">
          <ProgressBar
            value={a.progress ?? 0}
            max={1}
            size="sm"
            label={labels.uploading(a.name)}
            className="bg-black/30"
          />
        </span>
      )}
      {a.status === "failed" && (
        <span className="absolute inset-0 flex items-center justify-center bg-negative/70 text-white">
          <WarningCircle weight="fill" className="size-5" aria-hidden="true" />
          <span className="sr-only">{labels.uploadFailed}</span>
        </span>
      )}
    </Pressable>
  );
}

function FileTile({
  attachment: a,
  onRetry,
}: {
  attachment: Attachment;
  onRetry?: (a: Attachment) => void;
}) {
  const labels = useContext(Labels);
  const failed = a.status === "failed";
  return (
    <div
      className={cn(
        "flex h-20 w-56 items-center gap-3 rounded-2xl px-3",
        failed ? "bg-negative/10" : "bg-tint",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          failed ? "bg-negative/15 text-negative" : "bg-tint text-muted-foreground",
        )}
      >
        <FileGlyph type={a.type} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-medium">{a.name}</span>
        {a.status === "uploading" ? (
          <span className="mt-1.5 block">
            <ProgressBar
              value={a.progress ?? 0}
              max={1}
              size="sm"
              label={labels.uploading(a.name)}
              valueText={`${Math.round((a.progress ?? 0) * 100)}%`}
            />
            <span className="mt-1 block font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
              {labels.progress(Math.round((a.progress ?? 0) * 100), formatBytes(a.size))}
            </span>
          </span>
        ) : failed ? (
          <span className="flex flex-col items-start gap-0.5 text-xs text-negative">
            <span className="max-w-full truncate">{a.error ?? labels.uploadFailed}</span>
            {onRetry && (
              <Pressable
                onClick={() => onRetry(a)}
                className="-ms-1.5 inline-flex h-5 items-center gap-1 rounded-full px-1.5 font-medium hover:bg-negative/15"
              >
                <ArrowClockwise weight="bold" className="size-3" aria-hidden="true" />
                {labels.retry}
              </Pressable>
            )}
          </span>
        ) : (
          <span className="block font-mono text-[0.6875rem] text-muted-foreground">
            {extension(a.name)} · {formatBytes(a.size)}
          </span>
        )}
      </span>
    </div>
  );
}

/** The only capability needed to restore focus later; structurally true of
 * every HTML/SVG/MathML element, which is all `activeElement` can ever be. */
const canTakeFocus = (
  el: Element | null,
): el is Element & Pick<HTMLOrSVGElement, "focus"> => el !== null && "focus" in el;

function Lightbox({
  attachment,
  onClose,
}: {
  attachment: Attachment | null;
  onClose: () => void;
}) {
  const labels = useContext(Labels);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<(Element & Pick<HTMLOrSVGElement, "focus">) | null>(null);

  useEffect(() => {
    if (!attachment) {
      return;
    }
    const active = document.activeElement;
    returnFocus.current = canTakeFocus(active) ? active : null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
      // Only one focusable control inside, so Tab stays on it.
      if (e.key === "Tab") {
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      returnFocus.current?.focus();
    };
  }, [attachment, onClose]);

  return (
    <AnimatePresence>
      {attachment && (
        <motion.div
          key="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={attachment.name}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: enter }}
          exit={{ opacity: 0, transition: exit }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-6"
        >
          <motion.figure
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: { ...enter, duration: 0.24 } }}
            exit={{ opacity: 0, scale: 0.98, transition: exit }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-full max-w-3xl flex-col gap-2 rounded-[1.375rem] bg-surface p-1.5"
          >
            <img
              src={attachment.src}
              alt={attachment.alt ?? attachment.name}
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
            <figcaption className="flex items-center gap-2 ps-3 pe-1 pb-0.5 text-[0.8125rem]">
              <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {formatBytes(attachment.size)}
              </span>
              <IconButton
                ref={closeRef}
                icon={X}
                iconWeight="bold"
                label={labels.closePreview}
                onClick={onClose}
              />
            </figcaption>
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
