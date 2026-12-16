"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { pgBoolean, pgNumber, pgText } from "@/lib/playground";
import type { PlaygroundValues } from "@/lib/playground";
import { useMockRun, wait } from "@registry/use-mock-run/use-mock-run";
import { ConfirmationCard } from "./confirmation-card";
import type { ConfirmationItem, ConfirmationStatus } from "./confirmation-card";

/** Keeps a Latin name or code in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

/** The same booking in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    locale: string;
    title: string;
    subtitle: string;
    items: Record<"rooms" | "venue" | "dinner" | "transfer", [string, string]>;
    fees: [string, string];
    warning: string;
    doneAt: string;
    confirm: string;
    done: string;
  }
> = {
  en: {
    locale: "en-US",
    title: "Book the Porto offsite",
    subtitle: "Mar 12–14 · 6 people",
    items: {
      rooms: ["Hotel rooms", "Casa do Rio, Porto · 2 nights"],
      venue: ["Meeting room", "Full day, Mar 13"],
      dinner: ["Team dinner", "Mar 13, 20:00 · 7 people"],
      transfer: ["Airport transfer", "Van, both ways"],
    },
    fees: ["Service fee", "City tax"],
    warning: "Rooms become non-refundable on Mar 1.",
    doneAt: "Booked today, 14:32",
    confirm: "Book",
    done: "Booked",
  },
  ar: {
    locale: "ar",
    title: "حجز ملتقى الفريق في بورتو",
    subtitle: `${ltr("12–14")} مارس · 6 أشخاص`,
    items: {
      rooms: ["غرف الفندق", `${ltr("Casa do Rio, Porto")} · ليلتان`],
      venue: ["قاعة اجتماعات", "يوم كامل، 13 مارس"],
      dinner: ["عشاء الفريق", "13 مارس، 20:00 · 7 أشخاص"],
      transfer: ["نقل من المطار وإليه", "حافلة صغيرة، ذهابًا وإيابًا"],
    },
    fees: ["رسوم الخدمة", "ضريبة المدينة"],
    warning: "تصبح الغرف غير قابلة للاسترداد في 1 مارس.",
    doneAt: "حُجز اليوم، 14:32",
    confirm: "احجز",
    done: "تم الحجز",
  },
};

function itemsFor(text: (typeof copy)[DemoLocale]): Array<ConfirmationItem> {
  const { rooms, venue, dinner, transfer } = text.items;
  return [
    {
      id: "rooms",
      label: rooms[0],
      detail: rooms[1],
      amount: 360,
      quantity: 7,
      editable: true,
    },
    { id: "venue", label: venue[0], detail: venue[1], amount: 640, removable: true },
    { id: "dinner", label: dinner[0], detail: dinner[1], amount: 455, removable: true },
    {
      id: "transfer",
      label: transfer[0],
      detail: transfer[1],
      amount: 180,
      removable: true,
    },
  ];
}

type State = { items: Array<ConfirmationItem>; status: ConfirmationStatus };

export default function ConfirmationCardDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  if (props.variant === "Skeleton" || pgBoolean(props.playground, "loading", false)) {
    return <ConfirmationCardSkeletonDemo {...props} />;
  }
  return <ConfirmationCardLiveDemo {...props} />;
}

function ConfirmationCardSkeletonDemo({
  locale = "en",
  playground,
}: {
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const count = Math.min(4, Math.max(1, pgNumber(playground, "itemCount", 4)));
  return (
    <ConfirmationCard
      data={null}
      loading
      skeleton={{ count }}
      onEdit={() => {}}
      onCancel={() => {}}
      onConfirm={() => {}}
      confirmLabel={pgText(playground, "confirmLabel", "") || text.confirm}
    />
  );
}

function ConfirmationCardLiveDemo({
  variant,
  autoplay = true,
  locale = "en",
  playground,
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const items = itemsFor(text);
  const done = variant === "Done";
  const statusControl = pgText(playground, "status", "auto");
  const pinnedStatus: ConfirmationStatus | null =
    statusControl === "review" ||
    statusControl === "confirming" ||
    statusControl === "done"
      ? statusControl
      : null;

  const { state, setState } = useMockRun<State>(
    { items, status: done ? "done" : "review" },
    done || pinnedStatus !== null
      ? []
      : [
          wait(1500),
          {
            delay: 0,
            apply: (s) => ({
              ...s,
              items: s.items.map((i) => (i.id === "rooms" ? { ...i, quantity: 6 } : i)),
            }),
          },
          {
            delay: 1300,
            apply: (s) => ({ ...s, items: s.items.filter((i) => i.id !== "transfer") }),
          },
          { delay: 1500, apply: (s) => ({ ...s, status: "confirming" }) },
          { delay: 1300, apply: (s) => ({ ...s, status: "done" }) },
        ],
    { autoplay },
  );

  const count = Math.min(4, Math.max(1, pgNumber(playground, "itemCount", 4)));
  const editable = pgBoolean(playground, "editable", true);
  const showFees = pgBoolean(playground, "showFees", true);
  const showWarning = pgBoolean(playground, "showWarning", true);
  const currency = pgText(playground, "currency", "USD");

  const visibleItems = state.items.slice(0, count).map((item) => ({
    ...item,
    editable: editable ? item.editable : false,
    removable: editable ? item.removable : false,
  }));

  return (
    <ConfirmationCard
      data={{
        title: pgText(playground, "title", "") || text.title,
        subtitle: pgText(playground, "subtitle", "") || text.subtitle,
        items: visibleItems,
        fees: showFees
          ? [
              { label: text.fees[0], amount: 48 },
              { label: text.fees[1], amount: 36 },
            ]
          : undefined,
        warnings: showWarning ? [text.warning] : undefined,
        reference: "BK-48213",
        doneAt: text.doneAt,
      }}
      currency={currency}
      status={pinnedStatus ?? state.status}
      onItemsChange={(next) => setState((s) => ({ ...s, items: next }))}
      onConfirm={() => {
        setState((s) => ({ ...s, status: "confirming" }));
        setTimeout(() => setState((s) => ({ ...s, status: "done" })), 1200);
      }}
      onEdit={() => {}}
      onCancel={() => setState({ items, status: "review" })}
      onUndo={() => setState((s) => ({ ...s, status: "review" }))}
      confirmLabel={pgText(playground, "confirmLabel", "") || text.confirm}
      doneLabel={text.done}
    />
  );
}
