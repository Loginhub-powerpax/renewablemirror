import { AGENT_TOOLS, MCP_PROTOCOL_VERSIONS, MCP_SERVER_VERSION } from "@/lib/agent-tools";
import { LOGO_URL, ORG, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";

// MCP Server Card (SEP-1649): lets agents discover the MCP server at /mcp/ without connecting first.
export const dynamic = "force-static";

export function GET() {
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    name: "com.renewablemirror/news",
    title: `${SITE_NAME} News`,
    version: MCP_SERVER_VERSION,
    description: `Read-only access to ${SITE_NAME}: ${SITE_DESCRIPTION}`,
    websiteUrl: `${SITE_URL}/`,
    icons: [{ src: LOGO_URL, mimeType: "image/png" }],
    serverInfo: { name: "renewablemirror", title: `${SITE_NAME} News`, version: MCP_SERVER_VERSION },
    protocolVersion: MCP_PROTOCOL_VERSIONS[0],
    supportedProtocolVersions: MCP_PROTOCOL_VERSIONS,
    endpoint: `${SITE_URL}/mcp/`,
    remotes: [{ type: "streamable-http", url: `${SITE_URL}/mcp/` }],
    transport: { type: "streamable-http", endpoint: `${SITE_URL}/mcp/` },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    tools: AGENT_TOOLS.map(({ name, title, description, inputSchema }) => ({
      name,
      title,
      description,
      inputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    })),
    contact: { email: ORG.email },
  };
  return Response.json(card, {
    headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
  });
}
