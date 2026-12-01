import { AGENT_TOOLS, MCP_PROTOCOL_VERSIONS as PROTOCOL_VERSIONS, MCP_SERVER_VERSION } from "@/lib/agent-tools";
import { SITE_NAME } from "@/lib/config";

/**
 * Minimal stateless MCP server (Streamable HTTP transport, JSON responses, no sessions).
 * Endpoint: POST /mcp/  – read-only tools over the site's public news content.
 */
export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
};

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const ok = (id: RpcRequest["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: RpcRequest) {
  const isNotification = msg.id === undefined;
  if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string") return fail(msg?.id, -32600, "Invalid Request");

  switch (msg.method) {
    case "initialize": {
      const requested = String(msg.params?.protocolVersion || "");
      return ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "renewablemirror", title: `${SITE_NAME} News`, version: MCP_SERVER_VERSION },
        instructions: `Read-only access to ${SITE_NAME}, an Indian renewable energy news magazine. Use search_articles or get_latest_articles to find stories, then get_article for the full text.`,
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, {
        tools: AGENT_TOOLS.map(({ name, title, description, inputSchema }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations: { readOnlyHint: true, openWorldHint: false },
        })),
      });
    case "tools/call": {
      const tool = AGENT_TOOLS.find((t) => t.name === msg.params?.name);
      if (!tool) return fail(msg.id, -32602, `Unknown tool: ${String(msg.params?.name)}`);
      try {
        const text = await tool.run((msg.params?.arguments as Record<string, unknown>) || {});
        return ok(msg.id, { content: [{ type: "text", text }], isError: false });
      } catch (e) {
        // tool errors are reported in the result so the model can see and correct them
        return ok(msg.id, { content: [{ type: "text", text: e instanceof Error ? e.message : "Tool failed" }], isError: true });
      }
    }
    default:
      if (isNotification) return null; // notifications/initialized, notifications/cancelled, …
      return fail(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(fail(null, -32700, "Parse error"), { status: 400, headers: CORS });
  }
  const batch = Array.isArray(body);
  const messages = (batch ? body : [body]) as RpcRequest[];
  const responses = (await Promise.all(messages.map((m) => (m && m.id !== undefined ? handle(m) : handle(m).then(() => null))))).filter(
    (r) => r !== null,
  );
  // only notifications/responses were sent: acknowledge without a body
  if (responses.length === 0) return new Response(null, { status: 202, headers: CORS });
  return Response.json(batch ? responses : responses[0], { headers: CORS });
}

// No server-initiated stream: this server only answers requests.
export function GET() {
  return new Response("This MCP endpoint accepts JSON-RPC over POST (Streamable HTTP). See /.well-known/mcp/server-card.json", {
    status: 405,
    headers: { ...CORS, Allow: "POST, OPTIONS" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
