// Publishes the demo's MCP Server Card and AI Catalog so apps that open the page can discover /api/mcp.
// The documents follow the same scheme as examples/web-components.

export const MCP_PATH = '/api/mcp';
export const SERVER_CARD_PATH = '/mcp/server-card';
export const AI_CATALOG_PATH = '/.well-known/ai-catalog.json';
export const SERVER_CARD_TYPE = 'application/mcp-server-card+json';
export const AI_CATALOG_TYPE = 'application/ai-catalog+json';

const SERVER_CARD_SCHEMA = 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json';

function forwardedProto(request: { headers?: Record<string, unknown> }): string | null {
  const header = request.headers?.['x-forwarded-proto'];
  if (typeof header !== 'string') {
    return null;
  }
  const first = header.split(',')[0].trim().toLowerCase();
  return first === 'https' || first === 'http' ? first : null;
}

export function requestOrigin(
  request: { headers?: Record<string, unknown>; socket?: unknown },
  fallbackPort = 7108,
): string {
  const socket = request.socket as { encrypted?: boolean } | undefined;
  const scheme = socket?.encrypted || forwardedProto(request) === 'https' ? 'https' : 'http';
  const host = typeof request.headers?.host === 'string' ? request.headers.host.trim() : '';
  if (host && !/[\s/@?#\\]/.test(host)) {
    try {
      const parsed = new URL(`${scheme}://${host}`);
      if (
        parsed.origin !== 'null'
        && parsed.hostname
        && !parsed.username
        && !parsed.password
        && parsed.pathname === '/'
        && !parsed.search
        && !parsed.hash
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall through to the local fallback below.
    }
  }
  return `http://localhost:${fallbackPort}`;
}

export function serverCard(origin: string): Record<string, unknown> {
  return {
    $schema: SERVER_CARD_SCHEMA,
    name: 'vintage-shop',
    title: 'Vintage Shop Demo',
    version: '0.1.0',
    description: 'Search a sample vintage clothing catalog by brand, size and maximum price.',
    remotes: [{ type: 'streamable-http', url: new URL(MCP_PATH, origin).href }],
  };
}

export function aiCatalog(): Record<string, unknown> {
  return {
    specVersion: '1.0',
    entries: [
      {
        identifier: 'urn:air:vintage-shop:mcp:catalog',
        type: SERVER_CARD_TYPE,
        url: SERVER_CARD_PATH,
      },
    ],
  };
}

export function serveDiscovery(
  request: { method?: string; headers?: Record<string, unknown>; socket?: unknown },
  response: {
    writeHead: (status: number, headers?: Record<string, string>) => unknown;
    end: (body?: string) => unknown;
  },
  pathname: string,
  fallbackPort = 7108,
): boolean {
  let contentType: string;
  let document: Record<string, unknown>;
  if (pathname === SERVER_CARD_PATH) {
    contentType = SERVER_CARD_TYPE;
    document = serverCard(requestOrigin(request, fallbackPort));
  } else if (pathname === AI_CATALOG_PATH) {
    contentType = AI_CATALOG_TYPE;
    document = aiCatalog();
  } else {
    return false;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return true;
  }
  const body = `${JSON.stringify(document, null, 2)}\n`;
  response.writeHead(200, { 'content-type': `${contentType}; charset=utf-8` });
  response.end(request.method === 'HEAD' ? undefined : body);
  return true;
}
