import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ScrollArea } from "@/components/ui/scroll-area";

<ScrollArea label="Release notes" className="h-48">
  {notes}
</ScrollArea>`,
  props: [
    {
      name: "label",
      type: "string",
      description: "Names the scrolling region for screen readers.",
    },
    {
      name: "className",
      type: "string",
      description: "Classes for the frame, including its height.",
    },
    {
      name: "contentClassName",
      type: "string",
      description: "Padding and layout of the content.",
    },
    {
      name: "children",
      type: "ReactNode",
      required: true,
      description: "The scrolling content.",
    },
  ],
};
