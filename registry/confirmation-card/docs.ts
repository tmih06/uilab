import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { useState } from "react";
import { ConfirmationCard } from "@/components/ui/confirmation-card";

// Before an agent spends money or changes something real, show what it will do.
export function ConfirmDeploy({ plan }: { plan: DeployPlan }) {
  const [items, setItems] = useState(plan.items);
  const [status, setStatus] = useState<"review" | "confirming" | "done">("review");

  return (
    <ConfirmationCard
      data={{ title: plan.title, items, fees: plan.fees, warnings: plan.warnings, reference: plan.id }}
      status={status}
      onItemsChange={setItems}
      onConfirm={async (final) => {
        setStatus("confirming");
        await agent.approve(plan.callId, final);
        setStatus("done");
      }}
      onUndo={() => agent.revert(plan.callId)}
      onCancel={() => agent.deny(plan.callId)}
    />
  );
}

// Pass null while the agent is still drafting the action; the row, total and
// action shapes load as placeholders and the buttons stay disabled.
export function ConfirmDeployState({ query }: { query: PlanQuery }) {
  return (
    <ConfirmationCard
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "{ title: string; subtitle?: string; items: ConfirmationItem[]; fees?: ConfirmationFee[]; warnings?: string[]; reference?: string; doneAt?: string } | null",
      required: true,
      description:
        "What the agent is about to do. Totals are computed from items × quantity plus fees. Pass null while the action parameters load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale data is available. Confirm, Edit and Cancel render disabled — distinct from the confirming spinner.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of line item placeholders.",
    },
    {
      name: "status",
      type: '"review" | "confirming" | "done"',
      default: '"review"',
      description: "Review with editable items, a loading confirm, or the done summary.",
    },
    {
      name: "onItemsChange",
      type: "(items: ConfirmationItem[]) => void",
      description: "Called when a quantity changes or an item is removed.",
    },
    {
      name: "onConfirm",
      type: "(items: ConfirmationItem[]) => void",
      description: "The primary button. Its label includes the total.",
    },
    {
      name: "onEdit / onCancel",
      type: "() => void",
      description: "Show Edit and Cancel buttons next to Confirm.",
    },
    {
      name: "onUndo",
      type: "() => void",
      description: "In the done state, shows an Undo countdown for `undoSeconds`.",
    },
    {
      name: "undoSeconds",
      type: "number",
      default: "30",
      description: "Length of the undo window.",
    },
    {
      name: "currency",
      type: "string",
      default: '"USD"',
      description: "ISO currency for amounts.",
    },
    {
      name: "confirmLabel / doneLabel",
      type: "string",
      default: '"Confirm" / "Done"',
      description: 'Verbs for your domain, e.g. "Deploy" / "Deployed".',
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for amounts.",
    },
    {
      name: "labels",
      type: "Partial<ConfirmationCardLabels>",
      description:
        'Your own UI strings (loading, Subtotal, Total, Undo…), for translating. Right-to-left works under `dir="rtl"`.',
    },
    { name: "className", type: "string", description: "Extra classes for the shell." },
  ],
  types: `type ConfirmationItem = {
  id: string;
  label: string;
  detail?: string;
  amount: number;    // one unit
  quantity?: number; // defaults to 1
  editable?: boolean;  // quantity stepper
  removable?: boolean; // remove button
};`,
};
