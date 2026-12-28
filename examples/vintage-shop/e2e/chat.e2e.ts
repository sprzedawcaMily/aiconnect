// End-to-end test without a real TensorPass account or site key: the page loads the real AI Connect
// web component from jsDelivr, the chat talks to a played TensorPass gateway that asks for search_items,
// and the browser calls the demo's real /api/mcp server for the catalog result before the final answer.

import { expect, test } from '@playwright/test';
import type { BrowserContext, Page, Route } from '@playwright/test';

const ORIGIN = 'http://localhost:7108';
const GATEWAY = 'https://plan.tensorpass.app';
const CORS = {
  'access-control-allow-origin': ORIGIN,
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title, x-tensorpass-dev-id',
  'access-control-allow-methods': 'GET, POST',
};

interface PlayedRequest {
  messages: { role: string; content: unknown; tool_call_id?: string }[];
}

interface PlayedChat {
  body: PlayedRequest;
}

function event(delta: unknown, finishReason: string | null): string {
  return `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finishReason }] })}\n\n`;
}

function toolCallStream(): string {
  const call = {
    index: 0,
    id: 'call_1',
    type: 'function',
    function: { name: 'search_items', arguments: JSON.stringify({ brand: 'Nike', size: 'M', maxPrice: 200 }) },
  };
  return `${event({ tool_calls: [call] }, 'tool_calls')}data: [DONE]\n\n`;
}

function finalAnswerFromToolResult(request: PlayedRequest): string {
  const tool = request.messages.find((message) => message.role === 'tool');
  const raw = typeof tool?.content === 'string' ? tool.content : JSON.stringify(tool?.content);
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error(`search_items returned no JSON: ${raw}`);
  }
  const parsed = JSON.parse(raw.slice(start, end + 1)) as {
    items?: { brand: string; title: string; size: string; price: number }[];
  };
  const item = parsed.items?.[0];
  if (!item) {
    throw new Error(`search_items returned no item: ${raw}`);
  }
  const answer = `Mam dla Ciebie: ${item.brand} ${item.title}, rozmiar ${item.size}, ${item.price} zł.`;
  return `${event({ content: answer }, 'stop')}data: [DONE]\n\n`;
}

async function playGateway(context: BrowserContext): Promise<{ chats: PlayedChat[] }> {
  const played: { chats: PlayedChat[] } = { chats: [] };
  await context.route(`${GATEWAY}/**`, async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const { pathname } = new URL(route.request().url());
    if (pathname === '/v1/chat/completions') {
      const body = route.request().postDataJSON() as PlayedRequest;
      played.chats.push({ body });
      const lastRole = body.messages.at(-1)?.role;
      const stream = lastRole === 'tool' ? finalAnswerFromToolResult(body) : toolCallStream();
      await route.fulfill({
        status: 200,
        headers: { ...CORS, 'content-type': 'text/event-stream' },
        body: stream,
      });
      return;
    }
    await route.fulfill({ headers: CORS, json: {} });
  });
  return played;
}

async function signedIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-seeded')) {
      sessionStorage.setItem('e2e-seeded', '1');
      localStorage.setItem('aiconnect:web-account', JSON.stringify({
        account: 'tensorpass',
        accessToken: 'tpp-played',
        refreshToken: 'tpr-1',
        expiresAt: Date.now() + 600_000,
      }));
    }
  });
}

test('the vintage shop chat searches the catalog over MCP and answers from the tool result', async ({
  page,
  context,
}) => {
  const played = await playGateway(context);
  await signedIn(page);
  await page.goto('/');

  await expect(page.locator('script[data-site-key="tpk_e2e_vintage_demo"]')).toHaveCount(1);
  await expect(page.locator('.item-card')).toHaveCount(12);
  await expect(page.locator('.item-card[data-item-id="vnt-002"]')).toContainText('Nike');

  const chat = page.locator('aiconnect-chat');
  const input = chat.locator('.aic-field-input');
  await expect(input).toBeVisible({ timeout: 20_000 });
  await input.fill('Mam coś Nike w rozmiarze M do 200 zł?');
  await input.press('Enter');

  await expect(chat.locator('.aic-question')).toContainText('Nike');
  const answer = chat.locator('.aic-answer');
  await expect(answer).toContainText('Mam dla Ciebie: Nike', { timeout: 20_000 });
  await expect(answer).toContainText('149 zł');

  expect(played.chats).toHaveLength(2);
  const toolMessage = played.chats[1].body.messages.find((message) => message.role === 'tool');
  expect(JSON.stringify(toolMessage)).toContain('vnt-002');
  expect(JSON.stringify(toolMessage)).toContain('149');
});
