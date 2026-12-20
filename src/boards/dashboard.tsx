import { ArrowUpRight, CheckCircle, Clock, Pulse, Warning } from "@phosphor-icons/react";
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
import { IconTile, Panel } from "@/components/ui/surface";
import { TextField } from "@/components/ui/text-field";
import type { BoardFrame } from "@/lib/boards";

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

const stats: Array<Stat> = [
  {
    id: "mrr",
    label: "Monthly recurring revenue",
    value: "$48.2k",
    delta: 9.6,
    trend: [41.2, 42, 41.8, 43.5, 44.1, 45.9, 46.4, 48.2],
    hint: "vs. September",
  },
  {
    id: "active",
    label: "Weekly active teams",
    value: "1,231",
    delta: 7.9,
    trend: [980, 1012, 1005, 1060, 1101, 1094, 1188, 1231],
  },
  {
    id: "latency",
    label: "Median response time",
    value: "1.31s",
    delta: -5.1,
    higherIsBetter: false,
    trend: [1.62, 1.58, 1.55, 1.49, 1.44, 1.41, 1.38, 1.31],
  },
  {
    id: "churn",
    label: "Logo churn",
    value: "1.8%",
    delta: -10.2,
    higherIsBetter: false,
    trend: [2.4, 2.3, 2.5, 2.2, 2.1, 2, 1.9, 1.8],
  },
];

const navGroups: Array<SidebarNavGroup> = [
  {
    id: "workspace",
    title: "Workspace",
    links: [
      { id: "overview", href: "/overview", label: "Overview" },
      { id: "customers", href: "/customers", label: "Customers" },
      { id: "revenue", href: "/revenue", label: "Revenue" },
    ],
  },
  {
    id: "analyze",
    title: "Analyze",
    links: [
      { id: "reports", href: "/reports", label: "Reports" },
      { id: "activation", href: "/activation", label: "Activation" },
      { id: "retention", href: "/retention", label: "Retention" },
    ],
  },
];

const columns: Array<DataColumn<Customer>> = [
  { key: "account", label: "Account", sortable: true },
  { key: "owner", label: "Owner", priority: 2 },
  { key: "seats", label: "Seats", align: "right", priority: 3 },
  {
    key: "mrr",
    label: "MRR",
    align: "right",
    sortable: true,
    format: (value) => money(Number(value)),
  },
  {
    key: "health",
    label: "Health",
    format: (value) => {
      const raw = String(value);
      const health =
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
          {health ?? raw}
        </StatusPill>
      );
    },
  },
];

function DashboardScreen() {
  return (
    <div className="min-h-full bg-surface p-2 text-foreground">
      <div className="grid min-h-full grid-cols-[9.5rem_minmax(0,1fr)] gap-2">
        <Panel className="flex min-w-0 flex-col gap-3 p-3">
          <div className="flex items-center gap-2 px-1">
            <IconTile icon={Pulse} className="size-7 rounded-lg" />
            <div className="min-w-0">
              <p className="truncate text-[0.8125rem] font-medium">RelayOps</p>
              <p className="truncate text-[0.6875rem] text-muted-foreground">
                Customer intelligence
              </p>
            </div>
          </div>
          <SidebarNav
            groups={navGroups}
            currentPath="/overview"
            storageKey="board-dashboard-nav"
            className="gap-3 text-[0.8125rem]"
          />
        </Panel>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between gap-3 px-1 py-1">
            <div className="min-w-0">
              <h2 className="truncate text-[0.9375rem] font-medium">Overview</h2>
              <p className="truncate text-xs text-muted-foreground">
                Billing, product and support telemetry
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button size="xs" variant="quiet">
                Inspect
              </Button>
              <Button size="xs" variant="primary" icon={ArrowUpRight} iconWeight="bold">
                Create report
              </Button>
            </div>
          </div>
          <StatGrid title="October at a glance" data={stats} className="max-w-none" />
          <div className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-2">
            <ChartCard
              type="bar"
              title="Revenue momentum"
              subtitle="Self-serve vs. sales-led · last 8 weeks"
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
              title="Accounts needing attention"
              data={customers}
              columns={columns}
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

function FoundationsShelf() {
  return (
    <div className="flex min-h-full flex-col gap-2 bg-surface p-2 text-foreground">
      <Panel className="flex flex-col gap-3 p-4">
        <div>
          <h3 className="text-[0.9375rem] font-medium">Actions</h3>
          <p className="text-xs text-muted-foreground">Primary / secondary / quiet</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Create report</Button>
          <Button variant="secondary">Share</Button>
          <Button variant="quiet">Inspect</Button>
        </div>
      </Panel>
      <Panel className="flex flex-col gap-3 p-4">
        <h3 className="text-[0.9375rem] font-medium">States</h3>
        <div className="flex flex-wrap gap-1.5">
          <StatusPill tone="positive" icon={CheckCircle}>
            Live
          </StatusPill>
          <StatusPill tone="warning" icon={Clock}>
            Queued
          </StatusPill>
          <StatusPill tone="negative" icon={Warning}>
            Needs review
          </StatusPill>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Density</span>
            <span>72%</span>
          </div>
          <ProgressBar value={0.72} max={1} label="Density" />
        </div>
      </Panel>
      <Panel className="flex flex-col gap-3 p-4">
        <h3 className="text-[0.9375rem] font-medium">Controls</h3>
        <TextField label="Workspace name" placeholder="relayops-prod" />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">Range</span>
          <Segmented
            label="Range"
            defaultValue="weekly"
            options={[
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
        </div>
      </Panel>
    </div>
  );
}

function MobileScreen() {
  return (
    <div className="flex min-h-full flex-col gap-2 bg-surface p-2 text-foreground">
      <div className="px-1 py-1">
        <h3 className="text-[0.9375rem] font-medium">Today</h3>
        <p className="text-xs text-muted-foreground">Compact operating picture</p>
      </div>
      <StatGrid data={stats.slice(0, 2)} sparklines={false} className="max-w-none" />
      <ChartCard
        type="donut"
        title="Revenue momentum"
        subtitle="Compact operating picture"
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

export const dashboardFrames: Array<BoardFrame> = [
  {
    id: "overview",
    label: "Dashboard / Overview",
    description: "desktop screen",
    x: 0,
    y: 0,
    width: 760,
    height: 540,
    minWidth: 520,
    content: <DashboardScreen />,
  },
  {
    id: "foundations",
    label: "System / Foundations",
    description: "component shelf",
    x: 824,
    y: 0,
    width: 360,
    height: 580,
    minWidth: 300,
    content: <FoundationsShelf />,
  },
  {
    id: "mobile",
    label: "Dashboard / Mobile",
    description: "compact screen",
    x: 824,
    y: 520,
    width: 304,
    height: 420,
    minWidth: 280,
    content: <MobileScreen />,
  },
];
