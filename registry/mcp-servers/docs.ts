import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { McpServers } from "@/components/ui/mcp-servers";

export function Connectors({ query }: { query: McpServersQuery }) {
  // Pass null before the first response. While refetching, keep the stale
  // servers in data and set loading to reuse their cardinality without
  // displaying their tool or connection counts as current.
  return (
    <McpServers
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
      onToggleTool={(serverId, tool, enabled) =>
        mcp.setToolEnabled(serverId, tool, enabled)
      }
      onToggleServer={(serverId, enabled) => mcp.setAllTools(serverId, enabled)}
      onAuthorize={(server) => mcp.startOAuth(server.id)} // opens the provider's consent page
      onReconnect={(server) => mcp.restart(server.id)}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "McpServer[] | null",
      required: true,
      description:
        "Servers in display order, each with its status and tools. Pass null while they load; an empty array is valid loaded data.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale servers are available. Header counts are placeholders rather than false zeroes.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of server placeholders in Servers view or tool row placeholders in Tools view.",
    },
    {
      name: "view",
      type: '"servers" | "tools"',
      default: '"servers"',
      description:
        "Expandable servers with their tools, or one searchable list of every tool grouped by server.",
    },
    {
      name: "onToggleTool",
      type: "(serverId: string, tool: string, enabled: boolean) => void",
      description:
        "Called when a tool's switch flips. Tools are disabled unless the server is connected.",
    },
    {
      name: "onToggleServer",
      type: "(serverId: string, enabled: boolean) => void",
      description: "Called by the All tools switch inside an expanded server.",
    },
    {
      name: "onAuthorize",
      type: "(server: McpServer) => void",
      description: "Called by the Authorize button on servers that need auth.",
    },
    {
      name: "onReconnect",
      type: "(server: McpServer) => void",
      description: "Called by the Reconnect button on servers in the error state.",
    },
    {
      name: "defaultExpanded",
      type: "string",
      description: "Id of the server that starts expanded.",
    },
    {
      name: "labels",
      type: "Partial<McpServersLabels>",
      description:
        'Your own UI strings: the labels.loading announcement, status names, counts, buttons, search and screen-reader text, for translating. Right-to-left works under `dir="rtl"`; connection errors stay left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type McpServer = {
  id: string;
  name: string;
  transport: "stdio" | "http";
  status: "connected" | "connecting" | "needs-auth" | "error";
  error?: string; // shown on error rows
  tools: { name: string; description?: string; enabled: boolean }[];
};`,
};
