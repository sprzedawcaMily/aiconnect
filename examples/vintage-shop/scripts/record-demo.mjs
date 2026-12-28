// Records a short demo video of the vintage shop locally. The page and /api/mcp server are real; the
// TensorPass gateway is played, exactly as in e2e/chat.e2e.ts, so no account or real site key is needed.
// Usage: npm run build && node scripts/record-demo.mjs
// Output: test-results/demo-video/demo.webm (convert with ffmpeg to docs/demo.mp4).

import { spawn } from 'node:child_process';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = 7108;
const ORIGIN = `http://localhost:${PORT}`;
const GATEWAY = 'https://plan.tensorpass.app';
const VIDEO_DIR = 'test-results/demo-video';
const CORS = {
  'access-control-allow-origin': ORIGIN,
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title, x-tensorpass-dev-id',
  'access-control-allow-methods': 'GET, POST',
};

function event(delta, finishReason) {
  return `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finishReason }] })}\n\n`;
}

function toolCallStream() {
  const call = {
    index: 0,
    id: 'call_1',
    type: 'function',
    function: { name: 'search_items', arguments: JSON.stringify({ brand: 'Nike', size: 'M', maxPrice: 200 }) },
  };
  return `${event({ tool_calls: [call] }, 'tool_calls')}data: [DONE]\n\n`;
}

function finalAnswerFromToolResult(body) {
  const tool = body.messages.find((message) => message.role === 'tool');
  const raw = typeof tool?.content === 'string' ? tool.content : JSON.stringify(tool?.content);
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  const parsed = JSON.parse(raw.slice(start, end + 1));
  const item = parsed.items?.[0];
  if (!item) throw new Error(`search_items returned no item: ${raw}`);
  const answer =
    `Mam dla Ciebie: ${item.brand} ${item.title} — rozmiar ${item.size}, `
    + `stan ${item.condition.toLowerCase()}, kolor ${item.color.toLowerCase()}, ${item.price} zł (ID: ${item.id}).`;
  return `${event({ content: answer }, 'stop')}data: [DONE]\n\n`;
}

async function playGateway(context) {
  await context.route(`${GATEWAY}/**`, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const { pathname } = new URL(route.request().url());
    if (pathname === '/v1/chat/completions') {
      const body = route.request().postDataJSON();
      const lastRole = body.messages.at(-1)?.role;
      await route.fulfill({
        status: 200,
        headers: { ...CORS, 'content-type': 'text/event-stream' },
        body: lastRole === 'tool' ? finalAnswerFromToolResult(body) : toolCallStream(),
      });
      return;
    }
    await route.fulfill({ headers: CORS, json: {} });
  });
}

async function waitForServer() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`${ORIGIN}/healthz`);
      if (response.ok) return;
    } catch {
      // server is still starting
    }
    await sleep(150);
  }
  throw new Error('demo server did not start');
}

async function main() {
  const server = spawn(process.execPath, ['dist/src/server.js'], {
    env: { ...process.env, PORT: String(PORT), TENSORPASS_SITE_KEY: 'tpk_e2e_vintage_demo' },
    stdio: 'inherit',
  });
  try {
    await waitForServer();
    await rm(VIDEO_DIR, { recursive: true, force: true });
    await mkdir(VIDEO_DIR, { recursive: true });
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({
      baseURL: ORIGIN,
      viewport: { width: 1360, height: 850 },
      locale: 'pl-PL',
      recordVideo: { dir: VIDEO_DIR, size: { width: 1360, height: 850 } },
    });
    await playGateway(context);
    const page = await context.newPage();
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('demo-seeded')) {
        sessionStorage.setItem('demo-seeded', '1');
        localStorage.setItem('aiconnect:web-account', JSON.stringify({
          account: 'tensorpass',
          accessToken: 'tpp-played',
          refreshToken: 'tpr-1',
          expiresAt: Date.now() + 600_000,
        }));
      }
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    const input = page.locator('aiconnect-chat .aic-field-input');
    await input.waitFor({ state: 'visible', timeout: 20_000 });
    await sleep(2500);

    // Show the catalogue: scroll down through the cards and back to the top.
    for (const delta of [320, 320, 360, 360, 360, -360, -360, -360, -360, -320, -320]) {
      await page.mouse.move(520, 480);
      await page.mouse.wheel(0, delta);
      await sleep(950);
    }
    await sleep(1500);

    // Ask the chat a question about a Nike item in size M under 200 PLN.
    await input.click();
    await sleep(600);
    await input.pressSequentially('Mam coś Nike w rozmiarze M do 200 zł?', { delay: 85 });
    await sleep(1400);
    await input.press('Enter');

    const answer = page.locator('aiconnect-chat .aic-answer');
    await answer.waitFor({ state: 'visible', timeout: 20_000 });
    await answer.scrollIntoViewIfNeeded();
    await sleep(9000);
    await page.screenshot({ path: 'test-results/demo-video/demo-poster.png' });

    await context.close();
    await browser.close();
    const video = page.video();
    const tempVideo = await video.path();
    await copyFile(tempVideo, `${VIDEO_DIR}/demo.webm`);
    console.log(`Recorded ${VIDEO_DIR}/demo.webm`);
  } finally {
    server.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
