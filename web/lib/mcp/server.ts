/**
 * A small, stateless Model Context Protocol server for the Streamable HTTP
 * transport: JSON-RPC over POST, answered with application/json. No sessions
 * and no server-sent events, which suits serverless functions: every request
 * stands alone. Supports initialize, ping, tools/list and tools/call.
 */

export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;

export type JsonSchema = Record<string, unknown>;

export type ToolResult = { text: string; data?: unknown; isError?: boolean };

export type Tool<Ctx> = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  /** Tools that change something say so, so clients can ask before running them. */
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  run: (args: Record<string, unknown>, ctx: Ctx) => Promise<ToolResult>;
};

export type ServerInfo = { name: string; title: string; version: string; instructions: string };

type RpcRequest = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> };

const rpcError = (id: RpcRequest['id'], code: number, message: string) => ({ jsonrpc: '2.0' as const, id: id ?? null, error: { code, message } });

/** Errors a tool throws on purpose; shown to the model as a tool error, not a protocol error. */
export class ToolError extends Error {}

function checkArgs(schema: JsonSchema, args: Record<string, unknown>): string | null {
  const props = (schema.properties ?? {}) as Record<string, { type?: string; enum?: unknown[] }>;
  for (const req of (schema.required as string[] | undefined) ?? []) {
    if (args[req] === undefined || args[req] === null || args[req] === '') return `Missing required argument "${req}".`;
  }
  for (const [k, v] of Object.entries(args)) {
    const p = props[k];
    if (!p) continue;
    if (p.type === 'string' && typeof v !== 'string') return `"${k}" must be a string.`;
    if (p.type === 'integer' && !Number.isInteger(v)) return `"${k}" must be an integer.`;
    if (p.type === 'boolean' && typeof v !== 'boolean') return `"${k}" must be true or false.`;
    if (p.enum && !p.enum.includes(v)) return `"${k}" must be one of: ${p.enum.join(', ')}.`;
  }
  return null;
}

async function handleOne<Ctx>(msg: RpcRequest, tools: Tool<Ctx>[], info: ServerInfo, ctx: Ctx) {
  const isNotification = msg.id === undefined;
  switch (msg.method) {
    case 'initialize': {
      const asked = String(msg.params?.protocolVersion ?? '');
      const version = (PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : PROTOCOL_VERSIONS[0];
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          protocolVersion: version,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: info.name, title: info.title, version: info.version },
          instructions: info.instructions,
        },
      };
    }
    case 'ping':
      return isNotification ? null : { jsonrpc: '2.0', id: msg.id, result: {} };
    case 'tools/list':
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations })),
        },
      };
    case 'tools/call': {
      const name = String(msg.params?.name ?? '');
      const tool = tools.find((t) => t.name === name);
      if (!tool) return rpcError(msg.id, -32602, `Unknown tool "${name}". Call tools/list to see the tools you can use.`);
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      const bad = checkArgs(tool.inputSchema, args);
      if (bad) return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: bad }], isError: true } };
      try {
        const r = await tool.run(args, ctx);
        const result: Record<string, unknown> = { content: [{ type: 'text', text: r.text }], isError: Boolean(r.isError) };
        if (r.data !== undefined && r.data !== null && typeof r.data === 'object' && !Array.isArray(r.data)) result.structuredContent = r.data;
        return { jsonrpc: '2.0', id: msg.id, result };
      } catch (e) {
        if (e instanceof ToolError) return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: e.message }], isError: true } };
        console.error(`[mcp] ${name} failed:`, e);
        return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: `${name} failed on the server. Try again.` }], isError: true } };
      }
    }
    default:
      if (isNotification) return null; // notifications/initialized, notifications/cancelled, …
      return rpcError(msg.id, -32601, `Method "${msg.method}" is not supported.`);
  }
}

/** Answers one HTTP POST carrying a JSON-RPC message or batch. */
export async function handleMcpPost<Ctx>(req: Request, tools: Tool<Ctx>[], info: ServerInfo, ctx: Ctx): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(rpcError(null, -32700, 'Body is not JSON.'), { status: 400 });
  }
  const batch = Array.isArray(body);
  const msgs = (batch ? body : [body]) as RpcRequest[];
  if (msgs.length === 0 || msgs.length > 20 || msgs.some((m) => !m || m.jsonrpc !== '2.0' || typeof m.method !== 'string')) {
    return Response.json(rpcError(null, -32600, 'Expected a JSON-RPC 2.0 request.'), { status: 400 });
  }
  const out = (await Promise.all(msgs.map((m) => handleOne(m, tools, info, ctx)))).filter(Boolean);
  if (out.length === 0) return new Response(null, { status: 202 });
  return Response.json(batch ? out : out[0]);
}
