// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { CaretDown } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Accordion as UiAccordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import {
  Collapsible as UiCollapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import { useState } from "react";
import { cn } from "@/lib/utils";

const panelClass =
  "overflow-hidden opacity-100 transition-[height,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-closed:opacity-0 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none";

function TriggerContent({
  title,
  icon: IconComponent,
  meta,
}: {
  title: React.ReactNode;
  icon?: Icon;
  meta?: React.ReactNode;
}) {
  return (
    <>
      {IconComponent && (
        <IconComponent
          weight="fill"
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      )}
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {meta && (
        <span className="shrink-0 text-[0.8125rem] font-normal text-muted-foreground">
          {meta}
        </span>
      )}
      <CaretDown
        weight="bold"
        aria-hidden="true"
        className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] group-data-instant:transition-none group-data-open:rotate-180 motion-reduce:transition-none"
      />
    </>
  );
}

const triggerClass =
  "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-medium transition-[background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-foreground/[0.03] active:scale-[0.99] data-disabled:opacity-40";

export type AccordionItem = {
  id: string;
  title: React.ReactNode;
  icon?: Icon;
  meta?: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
};

export type AccordionProps = {
  items: Array<AccordionItem>;
  /** `single` keeps at most one item open; `multiple` lets any number open. */
  type?: "single" | "multiple";
  value?: Array<string>;
  defaultValue?: Array<string>;
  onValueChange?: (open: Array<string>) => void;
  className?: string;
};

/** A list of collapsible sections. Items separate by spacing, not dividers. */
export function Accordion({
  items,
  type = "single",
  value,
  defaultValue,
  onValueChange,
  className,
}: AccordionProps) {
  const [instant, setInstant] = useState(false);
  return (
    <UiAccordion
      multiple={type === "multiple"}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onValueChange?.(next);
      }}
      className={cn("flex flex-col gap-0.5", className)}
    >
      {items.map((item) => (
        <AccordionItem
          key={item.id}
          value={item.id}
          disabled={item.disabled}
          className="rounded-xl data-open:bg-foreground/[0.03]"
        >
          <AccordionHeader>
            <AccordionTrigger
              data-instant={instant || undefined}
              className={triggerClass}
            >
              <TriggerContent title={item.title} icon={item.icon} meta={item.meta} />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel
            className={panelClass}
            style={{ height: "var(--accordion-panel-height)" }}
          >
            <div className="px-3 pt-0.5 pb-3 text-[0.8125rem] text-muted-foreground">
              {item.content}
            </div>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </UiAccordion>
  );
}

export type CollapsibleProps = {
  title: React.ReactNode;
  icon?: Icon;
  meta?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
};

/** A single collapsible section, e.g. reasoning or details under an answer. */
export function Collapsible({
  title,
  icon,
  meta,
  open,
  defaultOpen = false,
  onOpenChange,
  disabled,
  className,
  children,
}: CollapsibleProps) {
  const [instant, setInstant] = useState(false);
  return (
    <UiCollapsible
      open={open}
      defaultOpen={defaultOpen}
      disabled={disabled}
      onOpenChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onOpenChange?.(next);
      }}
      className={cn("rounded-xl bg-foreground/[0.03]", className)}
    >
      <CollapsibleTrigger data-instant={instant || undefined} className={triggerClass}>
        <TriggerContent title={title} icon={icon} meta={meta} />
      </CollapsibleTrigger>
      <CollapsiblePanel
        className={panelClass}
        style={{ height: "var(--collapsible-panel-height)" }}
      >
        <div className="px-3 pt-0.5 pb-3 text-[0.8125rem] text-muted-foreground">
          {children}
        </div>
      </CollapsiblePanel>
    </UiCollapsible>
  );
}
