"use client";

import { useEffect } from "react";

/**
 * WebMCP: exposes the site's read-only tools (search, latest news, read article, contact details)
 * to AI agents running in the browser via navigator.modelContext.
 * Tool definitions and execution come from the site's MCP server at /mcp/, so they never drift
 * apart, and nothing is downloaded unless the browser actually supports WebMCP.
 */

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };
type ToolDef = { name: string; title?: string; description: string; inputSchema: object; annotations?: object };
type WebMcpTool = ToolDef & { execute: (args: Record<string, unknown>) => Promise<ToolResult> };
type ModelContext = {
  registerTool?: (tool: WebMcpTool) => { unregister?: () => void } | void;
  unregisterTool?: (name: string) => void;
  provideContext?: (ctx: { tools: WebMcpTool[] }) => void;
};

async function rpc<T>(method: string, params: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch("/mcp/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
    signal,
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.result as T;
}

export default function AgentTools() {
  useEffect(() => {
    const mc = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!mc || (!mc.registerTool && !mc.provideContext)) return;

    const controller = new AbortController();
    const cleanups: (() => void)[] = [];

    rpc<{ tools: ToolDef[] }>("tools/list", {}, controller.signal)
      .then(({ tools }) => {
        if (controller.signal.aborted) return;
        const webTools: WebMcpTool[] = tools.map((t) => ({
          name: t.name,
          title: t.title,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: t.annotations,
          execute: (args) => rpc<ToolResult>("tools/call", { name: t.name, arguments: args || {} }),
        }));
        if (mc.registerTool) {
          for (const tool of webTools) {
            try {
              const handle = mc.registerTool(tool);
              cleanups.push(() => (handle && handle.unregister ? handle.unregister() : mc.unregisterTool?.(tool.name)));
            } catch {
              /* already registered (e.g. React strict-mode double mount) */
            }
          }
        } else {
          mc.provideContext!({ tools: webTools });
          cleanups.push(() => mc.provideContext!({ tools: [] }));
        }
      })
      .catch(() => {
        /* MCP endpoint unreachable: no tools this page view */
      });

    return () => {
      controller.abort();
      cleanups.forEach((fn) => {
        try {
          fn();
        } catch {
          /* ignore */
        }
      });
    };
  }, []);

  return null;
}
