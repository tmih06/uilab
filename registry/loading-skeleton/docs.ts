import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { MessageSkeleton, Skeleton, SkeletonGroup, SkeletonScaffold } from "@/components/ui/loading-skeleton";

// Stale or representative data gives the skeleton the exact filled footprint.
{loading && data ? (
  <SkeletonScaffold label="Loading statistics">
    <Statistics data={data} />
  </SkeletonScaffold>
) : loading ? (
  <MessageSkeleton />
) : (
  <StreamingMessage data={message} />
)}

<SkeletonGroup label="Loading history" className="flex flex-col gap-2">
  {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-8" />)}
</SkeletonGroup>`,
  props: [
    {
      name: "Skeleton",
      type: "div props",
      description: "One block; size it with className. Hidden from assistive tech.",
    },
    {
      name: "SkeletonScaffold",
      type: "div props",
      description:
        "Skeletonizes its filled children in place, preserving their exact layout footprint. Use when stale or representative data is available.",
    },
    {
      name: "SkeletonScaffold.label / SkeletonGroup.label",
      type: "string",
      default: '"Loading"',
      description: "Spoken loading announcement, for translating.",
    },
    {
      name: "MessageSkeleton.lines",
      type: "number",
      default: "3",
      description: "Text lines under the name.",
    },
    {
      name: "CardSkeleton.media",
      type: "boolean",
      default: "true",
      description: "Show the image area.",
    },
    {
      name: "MessageSkeleton.label / CardSkeleton.label",
      type: "string",
      default: '"Loading message" / "Loading card"',
      description: "Spoken label, for translating.",
    },
  ],
};
