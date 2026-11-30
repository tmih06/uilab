"use client";

import { Bell, Gear, Users } from "@phosphor-icons/react";
import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Panel, Shell } from "@/components/ui/surface";
import { ListRow } from "./list-row";

const icons = [Gear, Users, Bell];

const copy: Record<DemoLocale, { rows: Array<string>; pills: Array<string> }> = {
  en: {
    rows: ["General", "Members", "Notifications"],
    pills: ["Overview", "Usage", "API"],
  },
  ar: {
    rows: ["عام", "الأعضاء", "الإشعارات"],
    pills: ["نظرة عامة", "الاستخدام", "الواجهة"],
  },
};

export default function ListRowDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = copy[locale];
  const [row, setRow] = useState(0);
  const [pill, setPill] = useState(0);
  return (
    <Shell className="max-w-sm">
      <Panel className="grid grid-cols-2 gap-3 p-1.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          {text.rows.map((label, index) => (
            <ListRow
              key={label}
              icon={icons[index]}
              current={row === index}
              onClick={() => setRow(index)}
            >
              {label}
            </ListRow>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          {text.pills.map((label, index) => (
            <ListRow
              key={label}
              shape="pill"
              current={pill === index}
              onClick={() => setPill(index)}
            >
              {label}
            </ListRow>
          ))}
        </div>
      </Panel>
    </Shell>
  );
}
