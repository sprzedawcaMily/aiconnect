// Serves the vintage shop demo page and its stateless Streamable HTTP MCP server at /api/mcp.
// The server holds the sample catalog and the two read-only tools: search_items and get_item.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { GET_ITEM, ITEM_TOOLS, SEARCH_ITEMS, getItem, searchItems } from './catalog.ts';
import { MCP_PATH, serveDiscovery } from './discovery.ts';
import { renderPage, resolveSiteKey } from './render.ts';

const PORT = Number(process.env.PORT) || 7108;

function vintageServer(): Server {
  const server = new Server({ name: 'vintage-shop', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: ITEM_TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const args = (params.arguments ?? {}) as Record<string, unknown>;
    if (params.name === SEARCH_ITEMS) {
      const found = searchItems(args);
      if ('error' in found) {
        return { isError: true, content: [{ type: 'text', text: found.error }] };
      }
      return { content: [{ type: 'text', text: JSON.stringify(found) }] };
    }
    if (params.name === GET_ITEM) {
      const found = getItem(args.id);
      if ('error' in found) {
        return { isError: true, content: [{ type: 'text', text: found.error }] };
      }
      return { content: [{ type: 'text', text: JSON.stringify(found) }] };
    }
    return { isError: true, content: [{ type: 'text', text: `Unknown tool ${params.name}` }] };
  });
  return server;
}

async function handleMcp(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== 'POST') {
    response.writeHead(405, { Allow: 'POST' });
    response.end();
    return;
  }
  const server = vintageServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  response.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(request, response);
}

export function createDemoServer(): ReturnType<typeof createServer> {
  return createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (serveDiscovery(request, response, pathname, PORT)) {
      return;
    }
    if (pathname === MCP_PATH) {
      handleMcp(request, response).catch((error: unknown) => {
        console.error(error);
        if (!response.headersSent) {
          response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
        }
        response.end('Internal server error');
      });
      return;
    }
    if (pathname === '/' || pathname === '/index.html') {
      const siteKey = resolveSiteKey(process.env.TENSORPASS_SITE_KEY);
      const html = renderPage(siteKey);
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(html);
      return;
    }
    if (pathname === '/healthz') {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  });
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (import.meta.url === entry) {
  const server = createDemoServer();
  server.listen(PORT, () => {
    const key = resolveSiteKey(process.env.TENSORPASS_SITE_KEY);
    console.log(`Vintage shop demo on http://localhost:${PORT}`);
    if (!key) {
      console.log('TENSORPASS_SITE_KEY is not set; the chat runs without free answers and TensorPass sign in.');
    }
  });
}
