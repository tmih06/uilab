"use client";

import { ArrowUpRight, CheckCircle, Clock, Pulse, Warning } from "@phosphor-icons/react";
import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { ChartCard } from "@/components/ui/chart-card";
import { DataTable } from "@/components/ui/data-table";
import type { DataColumn, DataRow } from "@/components/ui/data-table";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Segmented } from "@/components/ui/segmented-control";
import { SidebarNav } from "@/components/ui/sidebar-nav";
import type { SidebarNavGroup } from "@/components/ui/sidebar-nav";
import { StatGrid } from "@/components/ui/stat-grid";
import type { Stat } from "@/components/ui/stat-grid";
import { StatusPill } from "@/components/ui/status-pill";
import { Panel } from "@/components/ui/surface";
import { TextField } from "@/components/ui/text-field";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean } from "@/lib/playground";
import { DesignBoard } from "./design-board";
import type { DesignBoardFrame } from "./design-board";

type Customer = DataRow & {
  account: string;
  owner: string;
  seats: number;
  mrr: number;
  health: string;
};

const customers: Array<Customer> = [
  {
    id: "c1",
    account: "Northwind Labs",
    owner: "Mira Chen",
    seats: 420,
    mrr: 18_400,
    health: "Healthy",
  },
  {
    id: "c2",
    account: "Halcyon Health",
    owner: "Owen Hart",
    seats: 310,
    mrr: 14_950,
    health: "Healthy",
  },
  {
    id: "c3",
    account: "Brightline Freight",
    owner: "Aya Nassar",
    seats: 188,
    mrr: 9020,
    health: "Watch",
  },
  {
    id: "c4",
    account: "Copperleaf Studio",
    owner: "Jonas Berg",
    seats: 96,
    mrr: 4610,
    health: "At risk",
  },
];

const money = (n: number) => `$${(n / 1000).toFixed(1)}k`;

type Copy = {
  boardTitle: string;
  boardSubtitle: string;
  frames: {
    overview: string;
    foundations: string;
    mobile: string;
  };
  frameDescriptions: {
    overview: string;
    foundations: string;
    mobile: string;
  };
  product: string;
  workspace: string;
  nav: {
    workspace: string;
    analyze: string;
    links: {
      overview: string;
      customers: string;
      revenue: string;
      reports: string;
      activation: string;
      retention: string;
    };
  };
  stats: Record<"mrr" | "active" | "latency" | "churn", string>;
  statsTitle: string;
  statsSubtitle: string;
  chartTitle: string;
  chartSubtitle: string;
  tableTitle: string;
  columns: Record<"account" | "owner" | "seats" | "mrr" | "health", string>;
  health: Record<"Healthy" | "Watch" | "At risk", string>;
  shelf: {
    actions: string;
    states: string;
    controls: string;
    density: string;
    primary: string;
    secondary: string;
    quiet: string;
    live: string;
    queued: string;
    review: string;
    field: string;
    fieldPlaceholder: string;
    range: string;
    weekly: string;
    monthly: string;
  };
  mobileTitle: string;
  mobileSubtitle: string;
};

const copy: Copy = {
  boardTitle: "RelayOps dashboard system",
  boardSubtitle: "Three artboards composed from registry components",
  frames: {
    overview: "Dashboard / Overview",
    foundations: "System / Foundations",
    mobile: "Dashboard / Mobile",
  },
  frameDescriptions: {
    overview: "desktop screen",
    foundations: "component shelf",
    mobile: "compact screen",
  },
  product: "RelayOps",
  workspace: "Customer intelligence",
  nav: {
    workspace: "Workspace",
    analyze: "Analyze",
    links: {
      overview: "Overview",
      customers: "Customers",
      revenue: "Revenue",
      reports: "Reports",
      activation: "Activation",
      retention: "Retention",
    },
  },
  stats: {
    mrr: "Monthly recurring revenue",
    active: "Weekly active teams",
    latency: "Median response time",
    churn: "Logo churn",
  },
  statsTitle: "October at a glance",
  statsSubtitle: "Billing, product and support telemetry",
  chartTitle: "Revenue momentum",
  chartSubtitle: "Self-serve vs. sales-led · last 8 weeks",
  tableTitle: "Accounts needing attention",
  columns: {
    account: "Account",
    owner: "Owner",
    seats: "Seats",
    mrr: "MRR",
    health: "Health",
  },
  health: { Healthy: "Healthy", Watch: "Watch", "At risk": "At risk" },
  shelf: {
    actions: "Actions",
    states: "States",
    controls: "Controls",
    density: "Density",
    primary: "Create report",
    secondary: "Share",
    quiet: "Inspect",
    live: "Live",
    queued: "Queued",
    review: "Needs review",
    field: "Workspace name",
    fieldPlaceholder: "relayops-prod",
    range: "Range",
    weekly: "Weekly",
    monthly: "Monthly",
  },
  mobileTitle: "Today",
  mobileSubtitle: "Compact operating picture",
};

const statsFor = (text: Copy): Array<Stat> => [
  {
    id: "mrr",
    label: text.stats.mrr,
    value: "$48.2k",
    delta: 9.6,
    trend: [41.2, 42, 41.8, 43.5, 44.1, 45.9, 46.4, 48.2],
    hint: "vs. September",
  },
  {
    id: "active",
    label: text.stats.active,
    value: "1,231",
    delta: 7.9,
    trend: [980, 1012, 1005, 1060, 1101, 1094, 1188, 1231],
  },
  {
    id: "latency",
    label: text.stats.latency,
    value: "1.31s",
    delta: -5.1,
    higherIsBetter: false,
    trend: [1.62, 1.58, 1.55, 1.49, 1.44, 1.41, 1.38, 1.31],
  },
  {
    id: "churn",
    label: text.stats.churn,
    value: "1.8%",
    delta: -10.2,
    higherIsBetter: false,
    trend: [2.4, 2.3, 2.5, 2.2, 2.1, 2, 1.9, 1.8],
  },
];

const navGroups = (text: Copy): Array<SidebarNavGroup> => [
  {
    id: "workspace",
    title: text.nav.workspace,
    links: [
      { id: "overview", href: "/overview", label: text.nav.links.overview },
      { id: "customers", href: "/customers", label: text.nav.links.customers },
      { id: "revenue", href: "/revenue", label: text.nav.links.revenue },
    ],
  },
  {
    id: "analyze",
    title: text.nav.analyze,
    links: [
      { id: "reports", href: "/reports", label: text.nav.links.reports },
      { id: "activation", href: "/activation", label: text.nav.links.activation },
      { id: "retention", href: "/retention", label: text.nav.links.retention },
    ],
  },
];

const columnsFor = (text: Copy): Array<DataColumn<Customer>> => [
  { key: "account", label: text.columns.account, sortable: true },
  { key: "owner", label: text.columns.owner, priority: 2 },
  { key: "seats", label: text.columns.seats, align: "right", priority: 3 },
  {
    key: "mrr",
    label: text.columns.mrr,
    align: "right",
    sortable: true,
    format: (value) => money(Number(value)),
  },
  {
    key: "health",
    label: text.columns.health,
    format: (value) => {
      const raw = String(value);
      const health: keyof Copy["health"] | null =
        raw === "Healthy" || raw === "Watch" || raw === "At risk" ? raw : null;
      return (
        <StatusPill
          size="sm"
          tone={
            health === "Healthy"
              ? "positive"
              : health === "Watch"
                ? "warning"
                : "negative"
          }
          icon={health === "Healthy" ? CheckCircle : Warning}
        >
          {health ? text.health[health] : raw}
        </StatusPill>
      );
    },
  },
];

function DashboardScreen({ text }: { text: Copy }) {
  return (
    <div className="min-h-full bg-surface p-2 text-foreground">
      <div className="grid min-h-full grid-cols-[9.5rem_minmax(0,1fr)] gap-2">
        <Panel className="flex min-w-0 flex-col gap-3 p-3">
          <div className="flex items-center gap-2 px-1">
            <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
              <Pulse weight="fill" className="size-3.5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[0.8125rem] font-medium">{text.product}</p>
              <p className="truncate text-[0.6875rem] text-muted-foreground">
                {text.workspace}
              </p>
            </div>
          </div>
          <SidebarNav
            groups={navGroups(text)}
            currentPath="/overview"
            storageKey="design-board-demo-nav"
            className="gap-3 text-[0.8125rem]"
          />
        </Panel>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between gap-3 px-1 py-1">
            <div className="min-w-0">
              <h2 className="truncate text-[0.9375rem] font-medium">
                {text.nav.links.overview}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {text.statsSubtitle}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button size="xs" variant="quiet">
                {text.shelf.quiet}
              </Button>
              <Button size="xs" variant="primary" icon={ArrowUpRight} iconWeight="bold">
                {text.shelf.primary}
              </Button>
            </div>
          </div>
          <StatGrid
            title={text.statsTitle}
            data={statsFor(text)}
            className="max-w-none"
          />
          <div className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-2">
            <ChartCard
              type="bar"
              title={text.chartTitle}
              subtitle={text.chartSubtitle}
              total="$58.4k"
              partialLast
              data={{
                labels: [
                  "Sep 8",
                  "Sep 15",
                  "Sep 22",
                  "Sep 29",
                  "Oct 6",
                  "Oct 13",
                  "Oct 20",
                  "Oct 27",
                ],
                series: [
                  {
                    id: "self",
                    label: "Self-serve",
                    values: [412, 468, 431, 520, 588, 610, 654, 402],
                  },
                  {
                    id: "sales",
                    label: "Sales-led",
                    values: [96, 104, 88, 131, 120, 142, 150, 71],
                  },
                ],
              }}
              format={(value) => `${Math.round(value)}`}
              className="max-w-none"
            />
            <DataTable
              title={text.tableTitle}
              data={customers}
              columns={columnsFor(text)}
              pageSize={3}
              searchable={false}
              className="max-w-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FoundationsShelf({ text }: { text: Copy }) {
  return (
    <div className="flex min-h-full flex-col gap-2 bg-surface p-2 text-foreground">
      <Panel className="flex flex-col gap-3 p-4">
        <div>
          <h3 className="text-[0.9375rem] font-medium">{text.shelf.actions}</h3>
          <p className="text-xs text-muted-foreground">Primary / secondary / quiet</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">{text.shelf.primary}</Button>
          <Button variant="secondary">{text.shelf.secondary}</Button>
          <Button variant="quiet">{text.shelf.quiet}</Button>
        </div>
      </Panel>
      <Panel className="flex flex-col gap-3 p-4">
        <h3 className="text-[0.9375rem] font-medium">{text.shelf.states}</h3>
        <div className="flex flex-wrap gap-1.5">
          <StatusPill tone="positive" icon={CheckCircle}>
            {text.shelf.live}
          </StatusPill>
          <StatusPill tone="warning" icon={Clock}>
            {text.shelf.queued}
          </StatusPill>
          <StatusPill tone="negative" icon={Warning}>
            {text.shelf.review}
          </StatusPill>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{text.shelf.density}</span>
            <span>72%</span>
          </div>
          <ProgressBar value={0.72} max={1} label={text.shelf.density} />
        </div>
      </Panel>
      <Panel className="flex flex-col gap-3 p-4">
        <h3 className="text-[0.9375rem] font-medium">{text.shelf.controls}</h3>
        <TextField label={text.shelf.field} placeholder={text.shelf.fieldPlaceholder} />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">{text.shelf.range}</span>
          <Segmented
            label={text.shelf.range}
            defaultValue="weekly"
            options={[
              { value: "weekly", label: text.shelf.weekly },
              { value: "monthly", label: text.shelf.monthly },
            ]}
          />
        </div>
      </Panel>
    </div>
  );
}

function MobileScreen({ text }: { text: Copy }) {
  return (
    <div className="flex min-h-full flex-col gap-2 bg-surface p-2 text-foreground">
      <div className="px-1 py-1">
        <h3 className="text-[0.9375rem] font-medium">{text.mobileTitle}</h3>
        <p className="text-xs text-muted-foreground">{text.mobileSubtitle}</p>
      </div>
      <StatGrid
        data={statsFor(text).slice(0, 2)}
        sparklines={false}
        className="max-w-none"
      />
      <ChartCard
        type="donut"
        title={text.chartTitle}
        subtitle={text.mobileSubtitle}
        total="$48.2k"
        data={{
          labels: ["Oct"],
          series: [
            { id: "team", label: "Team", values: [18_200] },
            { id: "pro", label: "Pro", values: [11_400] },
            { id: "enterprise", label: "Enterprise", values: [18_600] },
          ],
        }}
        format={money}
        className="max-w-none"
      />
    </div>
  );
}

export default function DesignBoardDemo({
  variant = "Dashboard",
  autoplay = false,
  playground,
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy;
  const [selected, setSelected] = useState<string | null>(null);
  const loading = variant === "Skeleton" || pgBoolean(playground, "loading", false);

  if (variant === "Empty") {
    return (
      <DesignBoard title={text.boardTitle} subtitle={text.boardSubtitle} frames={[]} />
    );
  }

  const frames: Array<DesignBoardFrame> | null = loading
    ? null
    : [
        {
          id: "overview",
          title: text.frames.overview,
          description: text.frameDescriptions.overview,
          kind: "screen",
          x: 0,
          y: 0,
          width: 760,
          minWidth: 520,
          content: <DashboardScreen text={text} />,
        },
        {
          id: "foundations",
          title: text.frames.foundations,
          description: text.frameDescriptions.foundations,
          kind: "system",
          x: 824,
          y: 0,
          width: 360,
          minWidth: 300,
          content: <FoundationsShelf text={text} />,
        },
        {
          id: "mobile",
          title: text.frames.mobile,
          description: text.frameDescriptions.mobile,
          kind: "screen",
          x: 824,
          y: 520,
          width: 304,
          minWidth: 280,
          content: <MobileScreen text={text} />,
        },
      ];

  return (
    <DesignBoard
      title={text.boardTitle}
      subtitle={text.boardSubtitle}
      frames={frames}
      loading={loading}
      skeleton={{ count: 3 }}
      selectedId={selected}
      onSelectedIdChange={setSelected}
    />
  );
}
