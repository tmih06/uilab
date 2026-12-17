import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { AttachmentPreview, type Attachment } from "@/components/ui/attachment-preview";

export function ComposerAttachments({ files, setFiles }: {
  files: Attachment[];
  setFiles: (files: Attachment[]) => void;
}) {
  return (
    <AttachmentPreview
      data={files} // { id, name, size, type, src?, status, progress }
      onRemove={(file) => setFiles(files.filter((f) => f.id !== file.id))}
      onRetry={(file) => upload(file.id)}
    />
  );
}

// Pass null while the attachment metadata is in flight.
export function AttachmentsState({ query }: { query: AttachmentsQuery }) {
  return (
    <AttachmentPreview
      data={query.data ? toAttachments(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "Attachment[] | null",
      required: true,
      description:
        "Files in display order. Images with a src render as thumbnails that open an enlarged view; everything else renders as a file tile. Pass null while the first payload loads.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      default: "{ count: 3 }",
      description:
        "Shape hints for the loading state; count is the number of attachment placeholders.",
    },
    {
      name: "onRemove",
      type: "(attachment) => void",
      description:
        "Shows a remove button on each tile (on hover, focus, or always on touch).",
    },
    {
      name: "onRetry",
      type: "(attachment) => void",
      description: "Shows Retry on failed file uploads.",
    },
    {
      name: "onOpen",
      type: "(attachment | null) => void",
      description:
        "Called when an image opens in the enlarged view and with null when it closes.",
    },
    {
      name: "labels",
      type: "Partial<AttachmentPreviewLabels>",
      description:
        'Your own UI strings (remove, retry, upload progress and screen-reader text), for translating. Right-to-left works under `dir="rtl"`.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type Attachment = {
  id: string;
  name: string;
  size: number;          // bytes
  type: string;          // MIME type
  src?: string;          // images only
  alt?: string;
  status?: "uploading" | "ready" | "failed";
  progress?: number;     // 0–1 while uploading
  error?: string;
};`,
};
