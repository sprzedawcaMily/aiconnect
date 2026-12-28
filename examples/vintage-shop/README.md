# AI Connect demo: a vintage shop with a catalogue MCP server

## Demo recording

[Watch the 37-second demo recording (MP4)](docs/demo.mp4)

[![Vintage shop demo with AI Connect chat](docs/demo-poster.png)](docs/demo.mp4)

The recording shows the locally running demo: the 12-item catalogue, the question
"Mam coś Nike w rozmiarze M do 200 zł?" and the Polish answer with the concrete catalogue item
(Nike Kurtka wiatrówka Swoosh 90s, size M, 149 PLN, `vnt-002`). The page and `/api/mcp` server are
real; the TensorPass gateway is played as in `npm run test:e2e`, so no account or real site key is
needed for the recording. Re-record it with `npm run demo:record` (uses local Chrome; the script
writes `test-results/demo-video/demo.webm`).

A small job-application demo for TensorPass: a vintage shop page with twelve sample items and an
AI Connect chat (`<aiconnect-chat>`). The chat helps a visitor pick an item in Polish and may only
answer from the shop's catalogue, which it reads through the demo's own MCP server:

- `search_items(brand?, size?, maxPrice?)` — filters the sample catalogue.
- `get_item(id)` — returns one item with its price, condition, size, colour and availability.

The catalogue is fictional demo data in `src/catalog.ts`. There is no Kamochi database, no live
store data, no login, no payments and no deployment to `kamochi.pl`.

## Requirements

- Node.js 22 or newer (Node 26 is fine).
- Optional: a Chromium browser with AI Wallet, or a TensorPass account, to try a real answer.
- Optional: a TensorPass site key to enable free answers and Sign in with TensorPass.

## Run locally

```bash
cd examples/vintage-shop
npm install
cp .env.example .env   # optional, see "Getting a site key" below
npm start              # builds TypeScript and serves http://localhost:7108
```

Open <http://localhost:7108>. The page shows 12 sample items on the left and the AI Connect chat on
the right. `npm start` compiles `src/` and `tests/` with `tsc` and runs `dist/src/server.js`.

Without a site key the chat still loads, but it has no free answers and no TensorPass sign-in: to
ask a question you need AI Wallet connected to an AI account (or OpenRouter when offered). The
browser console warns that the site key is missing.

### Getting a site key

The site key is public (`tpk_...`), safe to put in page source, and is not a provider API key. The
demo injects it from `.env` into the script tag's `data-site-key`; with it, a visitor without any
account gets TensorPass free answers (3 answers in 24 hours per site) and can sign in with
TensorPass. Create one for local development:

```bash
npx @tensorpass/aiconnect site-key localhost
```

The command opens TensorPass sign-in in the browser. Alternatively create a key for `localhost` at
<https://plan.tensorpass.app/sites>. Put it in `.env`:

```dotenv
TENSORPASS_SITE_KEY=tpk_your_real_key
```

`.env` is ignored by git. `.env.example` contains only a placeholder and **no real key is
committed**. Keys work on `localhost` and `127.0.0.1` on any port, so the same key works for the
local demo.

Do not commit the real key by accident: keep it in `.env` only. If a key is ever exposed in a
commit or a public repo, revoke it on <https://plan.tensorpass.app/sites> and create a new one.

## Tests

```bash
npm test        # unit tests for the catalogue, tools and discovery documents
npm run test:e2e
```

`npm run test:e2e` starts the built server on `http://localhost:7108` and uses Playwright with the
locally installed Chrome. The test plays the TensorPass gateway (no real account, no real site key)
and checks the complete path: the real `<aiconnect-chat>` web component renders, a visitor asks
about a Nike jacket in size M under 200 PLN, the model asks for `search_items`, the browser calls
the real `/api/mcp` endpoint, and the final answer contains the item returned by the tool
(`vnt-002`, 149 PLN).

## How the flow works

```text
Visitor → <aiconnect-chat> (web component from jsDelivr)
            │  question + tools read from /api/mcp
            ▼
       AI Wallet / TensorPass account / free answers
            │  the visitor's own AI account runs the model
            ▼
       tool call: search_items({ brand: "Nike", size: "M", maxPrice: 200 })
            │  the SDK sends the call to the shop's MCP server
            ▼
       src/server.ts → src/catalog.ts
            │  returns JSON with matching items from the sample catalogue
            ▼
       model reads the tool result → answers in Polish → streamed to the page
```

1. `src/render.ts` renders the page from `ITEMS` and adds `<aiconnect-chat>` with
   `mcp="/api/mcp"` and a Polish system prompt. The system prompt tells the model to always use
   `search_items` and `get_item`, never guess prices or availability, and answer only from tool
   results.
2. The SDK (`@tensorpass/aiconnect-elements`) reads tool definitions from the MCP server over
   Streamable HTTP. The server is stateless: each POST gets a new MCP server and transport.
3. A tool result is JSON text. The model turns it into a short Polish answer with brand, size,
   price, condition, colour and item id.
4. `/mcp/server-card` and `/.well-known/ai-catalog.json` publish the MCP endpoint for apps that
   discover the page's server (same pattern as `examples/web-components`).

The site itself has no provider API key and pays nothing per answer: each answer runs on the
visitor's connected AI account or on TensorPass free answers when a site key is configured.

## MCP tools

| Tool | Arguments | Returns |
| --- | --- | --- |
| `search_items` | `brand` (string, optional), `size` (string, optional), `maxPrice` (number in PLN, optional) | `{ items: [...] }` with matching available items; no arguments lists all 12 |
| `get_item` | `id` (string, required) | `{ item: {...} }` or an MCP tool error for an unknown id |

Both tools are annotated `readOnlyHint: true` and `openWorldHint: false`, so the chat can run them
without asking the visitor for confirmation. `search_items` accepts a numeric string for
`maxPrice` defensively but rejects nonsense with a readable error the model can correct.

## What I learned about AI Connect

- **Site key.** A site key (`tpk_...`) is public and belongs in the page. It enables four things:
  free answers, Sign in with TensorPass, listing in Explore, and the Claude/ChatGPT connector. It
  works on `localhost` at any port. Without it the SDK warns in the console and the page only
  offers AI Wallet/OpenRouter.
- **Free answers.** With a site key, a visitor with no wallet and no sign-in gets 3 free answers
  in 24 hours per site. The gateway enforces the limit, solves a proof-of-work challenge with the
  SDK, and the module shows the remaining count; `freeAnswers: false` turns this off for private
  pages. Free answers may be used for model training, which is why this demo only sends a
  fictional catalogue.
- **MCP tools.** AI Connect keeps the data and tools on the site: the visitor's model calls the
  site's MCP server from the page. Streamable HTTP can be stateless (a fresh server/transport per
  request), tool descriptions and input schemas are the model's only contract, and
  `readOnlyHint: true` lets read-only tools run without an approval card. A relative `mcp="/api/mcp"`
  works because page and server share an origin; another origin needs CORS (see
  `examples/web-components`).
- **Web components.** One script tag from jsDelivr defines `<aiconnect-chat>`; the page can set
  `mcp`, `system`, `suggestions` and `tool-labels` as attributes. The chat UI copy is built in for
  `en`, `fr`, `he`, `ar` and `zh`; this demo uses Polish heading/placeholder/system prompt, so the
  answers and shop copy are Polish while the remaining component chrome stays English.

## Files

| File | What it does |
| --- | --- |
| `src/catalog.ts` | The 12 sample items and the `search_items` / `get_item` tool definitions and handlers |
| `src/render.ts` | Server-rendered Polish shop page with the item cards and `<aiconnect-chat>` |
| `src/server.ts` | HTTP server, stateless Streamable HTTP MCP endpoint at `/api/mcp`, `/healthz` |
| `src/discovery.ts` | MCP Server Card and AI Catalog documents |
| `tests/catalog.test.ts` | Catalogue and tool unit tests |
| `tests/discovery.test.ts` | Discovery document tests |
| `e2e/chat.e2e.ts` | Playwright end-to-end chat → MCP → answer test with a played gateway |
| `scripts/record-demo.mjs` | Records the local demo video into `test-results/demo-video/demo.webm` |
| `docs/demo.mp4`, `docs/demo-poster.png` | Demo recording and its poster shown at the top of this README |
| `.env.example` | Site key placeholder and port; copy to `.env` |
