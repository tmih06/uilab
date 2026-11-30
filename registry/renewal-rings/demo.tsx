"use client";

import { BellSimple, PencilSimpleLine } from "@phosphor-icons/react";
import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { RenewalRings } from "./renewal-rings";
import type { RenewalAction, RenewalContract } from "./renewal-rings";

// Fixed, so the server and the client draw the same clock face.
const TODAY = "2026-11-04";

const CONTRACTS: Array<RenewalContract> = [
  {
    id: "kestrel",
    name: "Kestrel",
    endDate: "2026-11-20",
    noticeDays: 30,
    value: 84_000,
    autoRenew: true,
  },
  {
    id: "northvale",
    name: "Northvale",
    endDate: "2026-12-08",
    noticeDays: 30,
    value: 280_000,
    autoRenew: true,
  },
  {
    id: "halden",
    name: "Halden",
    endDate: "2026-12-26",
    noticeDays: 30,
    value: 126_000,
    autoRenew: true,
  },
  {
    id: "orrery",
    name: "Orrery",
    endDate: "2027-01-14",
    noticeDays: 60,
    value: 480_000,
    autoRenew: false,
  },
  {
    id: "brightwell",
    name: "Brightwell",
    endDate: "2027-01-31",
    noticeDays: 30,
    value: 58_000,
    autoRenew: true,
  },
  {
    id: "cobalt",
    name: "Cobalt Bay",
    endDate: "2027-04-03",
    noticeDays: 90,
    value: 190_000,
    autoRenew: true,
  },
  {
    id: "marlow",
    name: "Marlow",
    endDate: "2027-06-27",
    noticeDays: 60,
    value: 72_000,
    autoRenew: false,
  },
  {
    id: "tessel",
    name: "Tessel",
    endDate: "2027-07-24",
    noticeDays: 30,
    value: 44_000,
    autoRenew: true,
  },
  {
    id: "quillon",
    name: "Quillon",
    endDate: "2027-08-31",
    noticeDays: 60,
    value: 132_000,
    autoRenew: true,
  },
  {
    id: "fenwick",
    name: "Fenwick",
    endDate: "2027-10-01",
    noticeDays: 30,
    value: 66_000,
    autoRenew: false,
  },
  {
    id: "ashgrove",
    name: "Ashgrove",
    endDate: "2027-10-22",
    noticeDays: 90,
    value: 210_000,
    autoRenew: true,
  },
];

/** Synced from the CRM mid-answer. */
const LARKSPUR: RenewalContract = {
  id: "larkspur",
  name: "Larkspur",
  endDate: "2027-01-05",
  noticeDays: 45,
  value: 96_000,
  autoRenew: true,
};

/** Agent notes on the contracts that have one, and the action labels. */
type Copy = {
  notes: Record<"kestrel" | "northvale" | "orrery" | "larkspur", string>;
  draft: string;
  remind: string;
  locale?: string;
  formatMonth?: (date: Date) => string;
};

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const copy: Record<DemoLocale, Copy> = {
  en: {
    notes: {
      kestrel:
        "Notice window already closed, so it renews on Nov 20 at the current rate.",
      northvale:
        "First deadline: notice by Nov 8 or it auto-renews for a year. Seats in use fell 31% this quarter, worth renegotiating.",
      orrery: "Largest renewal in the window. Procurement wants a decision by Nov 15.",
      larkspur:
        "Just synced from the CRM: the pilot converts to an annual plan unless you give notice by Nov 21.",
    },
    draft: "Draft notice",
    remind: "Remind me",
  },
  ar: {
    notes: {
      kestrel: "انتهت مهلة الإشعار، لذا يتجدد العقد في 20 نوفمبر بالسعر الحالي.",
      northvale:
        "أول موعد نهائي: الإشعار قبل 8 نوفمبر وإلا يتجدد العقد تلقائيًا لعام كامل. انخفضت المقاعد المستخدمة 31% هذا الربع، ما يستحق إعادة التفاوض.",
      orrery: "أكبر تجديد في هذه الفترة. يريد قسم المشتريات قرارًا قبل 15 نوفمبر.",
      larkspur:
        "تمت مزامنته للتو من CRM: تتحول التجربة إلى خطة سنوية ما لم ترسل إشعارًا قبل 21 نوفمبر.",
    },
    draft: "صياغة إشعار",
    remind: "ذكّرني",
    locale: "ar",
  },
};

const withNotes = (contracts: Array<RenewalContract>, c: Copy) =>
  contracts.map((contract) =>
    isKeyOf(contract.id, c.notes)
      ? { ...contract, note: c.notes[contract.id] }
      : contract,
  );

const actions = (c: Copy): Array<RenewalAction> => [
  {
    label: c.draft,
    icon: PencilSimpleLine,
    onSelect: () => {},
    hidden: (contract) => !contract.noticeDays || contract.id === "kestrel",
  },
  { label: c.remind, icon: BellSimple, onSelect: () => {} },
];

type State = { added: boolean; selected: string | null };

export default function RenewalRingsDemo(props: {
  variant?: string;
  autoplay?: boolean;
  thumbnail?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <RenewalRingsSkeletonDemo {...props} />;
  }
  return <RenewalRingsLiveDemo {...props} />;
}

function RenewalRingsSkeletonDemo({
  thumbnail = false,
  locale = "en",
}: {
  thumbnail?: boolean;
  locale?: DemoLocale;
}) {
  const c = copy[locale];
  return (
    <RenewalRings
      contracts={null}
      loading
      skeleton={{ count: 7 }}
      today={TODAY}
      maxRings={7}
      actions={actions(c)}
      formatMonth={c.formatMonth}
      details={!thumbnail}
    />
  );
}

function RenewalRingsLiveDemo({
  autoplay = true,
  thumbnail = false,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  thumbnail?: boolean;
  locale?: DemoLocale;
}) {
  const c = copy[locale];
  // Rings sweep in, the agent points at the first notice deadline, then a new
  // contract syncs in and takes its place among the rings.
  const steps: Array<MockStep<State>> = autoplay
    ? [
        wait(1500),
        { delay: 0, apply: (s) => ({ ...s, selected: "northvale" }) },
        { delay: 2600, apply: (s) => ({ ...s, added: true }) },
        { delay: 1400, apply: (s) => ({ ...s, selected: "larkspur" }) },
      ]
    : [];
  const { state } = useMockRun<State>(
    autoplay ? { added: false, selected: null } : { added: true, selected: "northvale" },
    steps,
    { autoplay },
  );
  // Once someone picks a ring, the script stops steering the selection.
  const [picked, setPicked] = useState<string | null | undefined>(undefined);

  return (
    <RenewalRings
      contracts={withNotes(state.added ? [...CONTRACTS, LARKSPUR] : CONTRACTS, c)}
      today={TODAY}
      maxRings={7}
      selectedId={picked !== undefined ? picked : state.selected}
      onSelectedChange={setPicked}
      actions={actions(c)}
      formatMonth={c.formatMonth}
      details={!thumbnail}
      intro={autoplay}
    />
  );
}
