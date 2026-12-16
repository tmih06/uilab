// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowClockwise,
  CaretDown,
  CheckCircle,
  CircleNotch,
  HardDrives,
  Key,
  WarningCircle,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { Button, Pressable } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { TextMorph } from "@/components/ui/text-morph";
import { Tag } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { SearchField } from "@/components/ui/text-field";
import {
  CSS_EASE_OUT,
  enter,
  exit,
  instant as noMotion,
  spring,
} from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export type McpServerStatus = "connected" | "connecting" | "needs-auth" | "error";

export type McpTool = { name: string; description?: string; enabled: boolean };

export type McpServer = {
  id: string;
  name: string;
  transport: "stdio" | "http";
  status: McpServerStatus;
  /** Shown on error rows, e.g. "ECONNREFUSED 127.0.0.1:5432". */
  error?: string;
  tools: Array<McpTool>;
};

export type McpServersSkeletonOptions = {
  /**
   * Number of server placeholders in the Servers view or tool row placeholders
   * in the Tools view before the real cardinality is known.
   */
  count?: number;
};

export type McpServersProps = {
  /** Pass null while the server list is loading. */
  data: Array<McpServer> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: McpServersSkeletonOptions;
  /** `servers` groups tools under expandable servers; `tools` is one searchable list. */
  view?: "servers" | "tools";
  onToggleTool?: (serverId: string, tool: string, enabled: boolean) => void;
  /** Turns every tool of a server on or off. */
  onToggleServer?: (serverId: string, enabled: boolean) => void;
  onAuthorize?: (server: McpServer) => void;
  onReconnect?: (server: McpServer) => void;
  defaultExpanded?: string;
  /** UI strings, for translating the panel. */
  labels?: Partial<McpServersLabels>;
  className?: string;
};

export type McpServersLabels = {
  /** Screen-reader announcement while servers and tools are loading. */
  loading: string;
  status: Record<McpServerStatus, string>;
  title: string;
  /** Header count; `enabled` and `connected` are animated numbers. */
  toolsEnabled: (enabled: ReactNode, total: number) => ReactNode;
  connected: (connected: ReactNode, total: number) => ReactNode;
  /** Under a server name, e.g. "3/4 tools". */
  toolCount: (on: number, total: number) => string;
  allTools: string;
  /** Screen-reader names of the switches. */
  allToolsOn: (server: string) => string;
  toolOn: (tool: string, server: string) => string;
  authorize: string;
  reconnect: string;
  search: string;
  noMatch: string;
  noMatchQuery: (query: string) => string;
  /** Search field clear button. */
  clear: string;
};

const defaultLabels: McpServersLabels = {
  loading: "Loading MCP servers",
  status: {
    connected: "Connected",
    connecting: "Connecting",
    "needs-auth": "Needs auth",
    error: "Error",
  },
  title: "MCP servers",
  toolsEnabled: (enabled, total) => (
    <>
      {enabled} of {total} tools enabled
    </>
  ),
  connected: (connected, total) => (
    <>
      {connected} of {total} connected
    </>
  ),
  toolCount: (on, total) => `${on}/${total} tools`,
  allTools: "All tools",
  allToolsOn: (server) => `All tools on ${server}`,
  toolOn: (tool, server) => `${tool} on ${server}`,
  authorize: "Authorize",
  reconnect: "Reconnect",
  search: "Search tools",
  noMatch: "No tools match",
  noMatchQuery: (query) => `Nothing matches “${query}”.`,
  clear: "Clear search",
};

const Labels = createContext(defaultLabels);

const statuses: Record<McpServerStatus, { icon: typeof CheckCircle; className: string }> =
  {
    connected: { icon: CheckCircle, className: "text-positive" },
    connecting: { icon: CircleNotch, className: "text-muted-foreground" },
    "needs-auth": { icon: Key, className: "text-warning" },
    error: { icon: WarningCircle, className: "text-negative" },
  };

function StatusTag({ status }: { status: McpServerStatus }) {
  const { icon: Icon, className } = statuses[status];
  const label = useContext(Labels).status[status];
  return (
    <span className={cn("flex items-center gap-1 text-xs", className)}>
      <Icon
        // The spinner is a line glyph; the status shapes are filled.
        weight={status === "connecting" ? "bold" : "fill"}
        className={cn(
          "size-3.5",
          status === "connecting" && "animate-spin motion-reduce:animate-none",
        )}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

function ToolRow({
  tool,
  server,
  onToggle,
}: {
  tool: McpTool;
  server: McpServer;
  onToggle?: McpServersProps["onToggleTool"];
}) {
  const labels = useContext(Labels);
  return (
    <li className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-tint-faint">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[0.8125rem]">{tool.name}</span>
        {tool.description && (
          <span className="block truncate text-xs text-muted-foreground">
            {tool.description}
          </span>
        )}
      </span>
      <Switch
        checked={tool.enabled}
        disabled={server.status !== "connected"}
        aria-label={labels.toolOn(tool.name, server.name)}
        onCheckedChange={(next) => onToggle?.(server.id, tool.name, next)}
      />
    </li>
  );
}

export function McpServers({
  data,
  loading = false,
  skeleton,
  ...props
}: McpServersProps) {
  const scaffoldLabels = useLabels("mcp-servers", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <McpServersLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <McpServersSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <McpServersLoaded {...props} data={data} />;
}

function McpServersLoaded({
  data,
  view = "servers",
  onToggleTool,
  onToggleServer,
  onAuthorize,
  onReconnect,
  defaultExpanded,
  labels: labelOverrides,
  className,
}: Omit<McpServersProps, "data" | "loading" | "skeleton"> & {
  data: Array<McpServer>;
}) {
  const labels = useLabels("mcp-servers", defaultLabels, labelOverrides);
  const [open, setOpen] = useState<string | null>(defaultExpanded ?? null);
  const [query, setQuery] = useState("");
  const [instant, setInstant] = useState(false);
  const reduce = useReducedMotion();
  const all = data.flatMap((s) => s.tools);
  const enabled = all.filter((t) => t.enabled).length;
  const connected = data.filter((s) => s.status === "connected").length;
  const q = query.trim().toLowerCase();

  const header = (
    <ShellHeader
      icon={HardDrives}
      title={labels.title}
      aside={
        <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
          {view === "tools"
            ? labels.toolsEnabled(<TextMorph value={String(enabled)} />, all.length)
            : labels.connected(<TextMorph value={String(connected)} />, data.length)}
        </span>
      }
    />
  );

  const serverAction = (server: McpServer) =>
    server.status === "needs-auth" ? (
      <Button
        variant="primary"
        onClick={() => onAuthorize?.(server)}
        className="h-7 px-3 text-xs"
      >
        {labels.authorize}
      </Button>
    ) : server.status === "error" ? (
      <Button
        icon={ArrowClockwise}
        iconWeight="bold"
        onClick={() => onReconnect?.(server)}
        className="h-7 px-3 text-xs"
      >
        {labels.reconnect}
      </Button>
    ) : null;

  return (
    <Labels.Provider value={labels}>
      <MotionConfig reducedMotion="user">
        <Shell aria-label={labels.title} className={cn("max-w-lg", className)}>
          {header}
          {view === "tools" ? (
            <Panel className="p-2">
              <SearchField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
                placeholder={labels.search}
                labels={{ clear: labels.clear }}
                className="mb-1"
              />
              {data.map((server) => {
                const tools = server.tools.filter(
                  (t) => !q || t.name.toLowerCase().includes(q),
                );
                if (!tools.length) {
                  return null;
                }
                return (
                  <div key={server.id} className="mt-2">
                    <p className="flex items-center justify-between px-3 py-1.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{server.name}</span>
                      {server.status !== "connected" && (
                        <StatusTag status={server.status} />
                      )}
                    </p>
                    <ul>
                      {tools.map((tool) => (
                        <ToolRow
                          key={tool.name}
                          tool={tool}
                          server={server}
                          onToggle={onToggleTool}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })}
              {q &&
                !data.some((s) =>
                  s.tools.some((t) => t.name.toLowerCase().includes(q)),
                ) && (
                  <EmptyState
                    compact
                    icon={MagnifyingGlass}
                    title={labels.noMatch}
                    description={labels.noMatchQuery(query)}
                  />
                )}
            </Panel>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {data.map((server) => {
                const expanded = open === server.id;
                const on = server.tools.filter((t) => t.enabled).length;
                const panelId = `mcp-${server.id}`;
                return (
                  <motion.li
                    key={server.id}
                    layout="position"
                    transition={spring}
                    className="rounded-2xl bg-surface-inset"
                  >
                    <div className="flex items-center gap-3 py-2.5 ps-3.5 pe-2.5">
                      <Pressable
                        press={false}
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={(e) => {
                          setInstant(e.detail === 0);
                          setOpen(expanded ? null : server.id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-start"
                      >
                        <CaretDown
                          weight="bold"
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
                            // Collapsed, the caret points to the end side.
                            !expanded && "-rotate-90 rtl:rotate-90",
                          )}
                          style={{ transitionTimingFunction: CSS_EASE_OUT }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium">
                              {server.name}
                            </span>
                            <Tag className="rounded-full">{server.transport}</Tag>
                          </span>
                          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <StatusTag status={server.status} />
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {labels.toolCount(on, server.tools.length)}
                            </span>
                          </span>
                        </span>
                      </Pressable>
                      {serverAction(server)}
                    </div>
                    <AnimatePresence initial={false}>
                      {server.status === "error" && server.error && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0, transition: exit }}
                          transition={enter}
                          className="overflow-hidden"
                        >
                          <span
                            dir="ltr"
                            className="mx-3.5 mb-3 block rounded-xl bg-negative/10 px-3 py-2 text-start font-mono text-xs text-negative"
                          >
                            {server.error}
                          </span>
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div
                          id={panelId}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{
                            height: 0,
                            opacity: 0,
                            transition: instant || reduce ? noMotion : exit,
                          }}
                          transition={instant || reduce ? noMotion : spring}
                          className="overflow-hidden"
                        >
                          <div className="mx-1.5 mb-1.5 rounded-xl bg-tint-soft p-1">
                            <div className="flex items-center justify-between px-3 py-1.5 text-xs text-muted-foreground">
                              <span>{labels.allTools}</span>
                              <Switch
                                checked={on === server.tools.length}
                                disabled={server.status !== "connected"}
                                aria-label={labels.allToolsOn(server.name)}
                                onCheckedChange={(next) =>
                                  onToggleServer?.(server.id, next)
                                }
                              />
                            </div>
                            <ul>
                              {server.tools.map((tool) => (
                                <ToolRow
                                  key={tool.name}
                                  tool={tool}
                                  server={server}
                                  onToggle={onToggleTool}
                                />
                              ))}
                            </ul>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </ul>
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {data
              .filter((s) => s.status !== "connected")
              .map((s) => `${s.name}: ${labels.status[s.status]}`)
              .join(". ")}
          </p>
        </Shell>
      </MotionConfig>
    </Labels.Provider>
  );
}

const mcpServerNameWidths = ["w-24", "w-32", "w-28", "w-36"];
const mcpToolNameWidths = ["w-32", "w-40", "w-28", "w-36"];
const mcpToolDescriptionWidths = ["w-44", "w-36", "w-40", "w-32"];

function McpToolRowSkeleton({ index }: { index: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton
          className={cn("h-3", mcpToolNameWidths[index % mcpToolNameWidths.length])}
        />
        <Skeleton
          className={cn(
            "h-2.5",
            mcpToolDescriptionWidths[index % mcpToolDescriptionWidths.length],
          )}
        />
      </div>
      <Skeleton className="h-7 w-12 shrink-0 rounded-full" />
    </div>
  );
}

function McpServerSkeleton({
  index,
  expanded,
  expandedToolCount,
}: {
  index: number;
  expanded: boolean;
  expandedToolCount: number;
}) {
  return (
    <div className="rounded-2xl bg-surface-inset">
      <div className="flex items-center gap-3 py-2.5 ps-3.5 pe-2.5">
        <Skeleton className="size-4 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Skeleton
              className={cn(
                "h-3.5",
                mcpServerNameWidths[index % mcpServerNameWidths.length],
              )}
            />
            <Skeleton className="h-4 w-12 rounded-full" />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-2.5 w-12" />
          </div>
        </div>
      </div>
      {expanded && (
        <div className="mx-1.5 mb-1.5 rounded-xl bg-tint-soft p-1">
          <div className="flex items-center justify-between px-3 py-1.5">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-7 w-12 rounded-full" />
          </div>
          {Array.from({ length: expandedToolCount }, (_, i) => (
            <McpToolRowSkeleton key={i} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function McpToolGroupSkeleton({ start, count }: { start: number; count: number }) {
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between px-3 py-1.5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-2.5 w-14" />
      </div>
      {Array.from({ length: count }, (_, i) => (
        <McpToolRowSkeleton key={i} index={start + i} />
      ))}
    </div>
  );
}

function McpServersSkeleton({
  data,
  view = "servers",
  defaultExpanded,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<McpServersProps, "loading">) {
  const labels = useLabels("mcp-servers", defaultLabels, labelOverrides);
  const count =
    skeleton?.count ??
    (view === "tools" ? data?.flatMap((server) => server.tools).length : data?.length) ??
    (view === "tools" ? 6 : 4);
  const staleExpanded = defaultExpanded
    ? data?.findIndex((server) => server.id === defaultExpanded)
    : undefined;
  const expandedIndex =
    defaultExpanded && count > 0
      ? staleExpanded !== undefined && staleExpanded >= 0
        ? Math.min(staleExpanded, count - 1)
        : 0
      : -1;
  const expandedToolCount =
    (defaultExpanded
      ? data?.find((server) => server.id === defaultExpanded)?.tools.length
      : undefined) ?? 4;
  const firstToolCount = Math.ceil(count / 2);
  const secondToolCount = count - firstToolCount;

  return (
    <Shell aria-label={labels.title} className={cn("max-w-lg", className)}>
      <ShellHeader
        icon={HardDrives}
        title={labels.title}
        aside={<Skeleton className="h-4 w-32" />}
      />
      <SkeletonGroup label={labels.loading}>
        {view === "tools" ? (
          <Panel className="p-2">
            <Skeleton className="mb-1 h-9 w-full rounded-full" />
            {firstToolCount > 0 && (
              <McpToolGroupSkeleton start={0} count={firstToolCount} />
            )}
            {secondToolCount > 0 && (
              <McpToolGroupSkeleton start={firstToolCount} count={secondToolCount} />
            )}
          </Panel>
        ) : (
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: count }, (_, index) => (
              <McpServerSkeleton
                key={index}
                index={index}
                expanded={index === expandedIndex}
                expandedToolCount={expandedToolCount}
              />
            ))}
          </div>
        )}
      </SkeletonGroup>
    </Shell>
  );
}
