// Checks that the demo publishes its MCP Server Card and AI Catalog pointing at /api/mcp.

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_CATALOG_PATH,
  AI_CATALOG_TYPE,
  MCP_PATH,
  SERVER_CARD_PATH,
  SERVER_CARD_TYPE,
  requestOrigin,
  serveDiscovery,
} from '../src/discovery.ts';

function responseOf() {
  return {
    status: 0,
    headers: {} as Record<string, string>,
    body: '',
    writeHead(status: number, headers: Record<string, string> = {}) {
      this.status = status;
      this.headers = headers;
      return this;
    },
    end(chunk = '') {
      this.body += chunk;
    },
  };
}

test('the server card points at the streamable HTTP endpoint and the AI catalog links the card', () => {
  const cardResponse = responseOf();
  assert.equal(
    serveDiscovery({ method: 'GET', headers: { host: 'localhost:7108' } }, cardResponse, SERVER_CARD_PATH),
    true,
  );
  assert.equal(cardResponse.status, 200);
  assert.equal(cardResponse.headers['content-type'], `${SERVER_CARD_TYPE}; charset=utf-8`);
  const card = JSON.parse(cardResponse.body);
  assert.equal(card.name, 'vintage-shop');
  assert.deepEqual(card.remotes, [{ type: 'streamable-http', url: `http://localhost:7108${MCP_PATH}` }]);

  const catalogResponse = responseOf();
  assert.equal(
    serveDiscovery({ method: 'GET', headers: { host: 'localhost:7108' } }, catalogResponse, AI_CATALOG_PATH),
    true,
  );
  assert.equal(catalogResponse.status, 200);
  assert.equal(catalogResponse.headers['content-type'], `${AI_CATALOG_TYPE}; charset=utf-8`);
  const catalog = JSON.parse(catalogResponse.body);
  assert.deepEqual(catalog.entries, [
    { identifier: 'urn:air:vintage-shop:mcp:catalog', type: SERVER_CARD_TYPE, url: SERVER_CARD_PATH },
  ]);
});

test('discovery answers HEAD, refuses POST and passes other paths through', () => {
  const head = responseOf();
  assert.equal(serveDiscovery({ method: 'HEAD' }, head, SERVER_CARD_PATH), true);
  assert.equal(head.status, 200);
  assert.equal(head.body, '');

  const post = responseOf();
  assert.equal(serveDiscovery({ method: 'POST' }, post, AI_CATALOG_PATH), true);
  assert.equal(post.status, 405);

  const other = responseOf();
  assert.equal(serveDiscovery({ method: 'GET' }, other, MCP_PATH), false);
});

test('requestOrigin falls back on a missing or malformed Host header', () => {
  assert.equal(requestOrigin({}), 'http://localhost:7108');
  assert.equal(requestOrigin({ headers: { host: 'evil.example/path' } }), 'http://localhost:7108');
  assert.equal(
    requestOrigin({ headers: { host: 'shop.example', 'x-forwarded-proto': 'https' } }),
    'https://shop.example',
  );
});
