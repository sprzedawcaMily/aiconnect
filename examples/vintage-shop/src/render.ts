// Renders the demo page. The item list is drawn from the same catalog the MCP server searches,
// and the site key goes into the script tag only; the repository keeps no real key.

import { ITEMS, type Item } from './catalog.ts';

export const SYSTEM_PROMPT = [
  'Jesteś asystentem sklepu vintage. Pomagasz dobrać rzecz z katalogu sklepu.',
  'Zawsze używaj narzędzia search_items, aby znaleźć rzeczy, a get_item, '
    + 'gdy potrzebujesz szczegółów konkretnej rzeczy.',
  'Odpowiadaj wyłącznie na podstawie wyników narzędzi. Nigdy nie zgaduj cen, rozmiarów, stanu ani dostępności.',
  'Jeśli nie ma pasującej rzeczy, powiedz to jasno i zaproponuj inne dostępne rzeczy z katalogu.',
  'Odpowiadaj po polsku, krótko i konkretnie. Podawaj markę, rozmiar, cenę, stan, kolor i ID rzeczy.',
].join(' ');

const SUGGESTIONS = [
  'Mam coś Nike w rozmiarze M do 200 zł?',
  'Pokaż bluzy w rozmiarze L do 180 zł',
  'Coś ciepłego na zimę do 200 zł',
];

const TOOL_LABELS = {
  search_items: 'Przeszukuję katalog',
  get_item: 'Sprawdzam szczegóły',
};

const SWATCHES: Record<string, string> = {
  Brązowy: '#8a5a3c',
  Granatowy: '#25324a',
  Niebieski: '#4c6d9c',
  Czerwony: '#a63d32',
  Beżowy: '#d6c3a1',
  Czarny: '#24211f',
  Kremowy: '#e8dcc4',
  Khaki: '#8a835d',
  Szary: '#8e8e8b',
  Biały: '#f1ede5',
  Zielony: '#536b4d',
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPrice(price: number): string {
  return `${new Intl.NumberFormat('pl-PL').format(price)} zł`;
}

export function resolveSiteKey(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (!value || /replace_with/i.test(value)) {
    return '';
  }
  return value;
}

function renderItem(item: Item): string {
  const swatch = SWATCHES[item.color] ?? '#b9b0a2';
  return `
        <article class="item-card" data-item-id="${escapeHtml(item.id)}">
          <div class="item-visual" style="--swatch: ${swatch}">
            <span>${escapeHtml(item.category)}</span>
          </div>
          <div class="item-body">
            <div class="item-topline">
              <span class="brand">${escapeHtml(item.brand)}</span>
              <code>${escapeHtml(item.id)}</code>
            </div>
            <h3>${escapeHtml(item.title)}</h3>
            <dl class="item-facts">
              <div><dt>Rozmiar</dt><dd>${escapeHtml(item.size)}</dd></div>
              <div><dt>Stan</dt><dd>${escapeHtml(item.condition)}</dd></div>
              <div><dt>Kolor</dt><dd>${escapeHtml(item.color)}</dd></div>
            </dl>
            <div class="item-bottom">
              <strong>${escapeHtml(formatPrice(item.price))}</strong>
              <span class="badge">${item.available ? 'Dostępne' : 'Sprzedane'}</span>
            </div>
          </div>
        </article>`;
}

export function renderPage(siteKey: string): string {
  const keyAttribute = siteKey ? ` data-site-key="${escapeHtml(siteKey)}"` : '';
  const items = ITEMS.map(renderItem).join('');
  const suggestions = escapeHtml(JSON.stringify(SUGGESTIONS));
  const toolLabels = escapeHtml(JSON.stringify(TOOL_LABELS));
  return `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Vintage Shop Demo – AI Connect</title>
    <meta
      name="description"
      content="Mały sklep vintage z czatem AI Connect i własnym serwerem MCP. Dane demonstracyjne."
    />
    <meta property="og:title" content="Vintage Shop Demo – AI Connect" />
    <meta
      property="og:description"
      content="Dwanaście przykładowych rzeczy vintage i czat, który dobiera je przez MCP."
    />
    <link rel="mcp" href="/mcp/server-card" />
    <script
      src="https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js"
      ${keyAttribute.trim()}
      defer
    ></script>
    <style>
      :root {
        --paper: #f5f0e6;
        --card: #fffdf8;
        --ink: #1f1c18;
        --muted: #6a6258;
        --line: #ded5c5;
        --accent: #b5522f;
        --accent-dark: #8e3d20;
      }

      * { box-sizing: border-box; }

      body {
        margin: 0;
        background:
          radial-gradient(circle at 12% 8%, rgba(181, 82, 47, 0.12), transparent 34%),
          var(--paper);
        color: var(--ink);
        font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
        line-height: 1.45;
      }

      a { color: inherit; }

      .shell {
        max-width: 1280px;
        margin: 0 auto;
        padding: 28px 22px 64px;
      }

      header.top {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        justify-content: space-between;
        gap: 18px;
        margin-bottom: 28px;
        border-bottom: 1px solid var(--line);
        padding-bottom: 20px;
      }

      .eyebrow {
        margin: 0 0 6px;
        color: var(--accent);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      h1 {
        margin: 0;
        font-family: Georgia, "Times New Roman", serif;
        font-size: clamp(34px, 5vw, 56px);
        font-weight: 700;
        letter-spacing: -0.03em;
        line-height: 1;
      }

      header.top p.lead {
        max-width: 620px;
        margin: 10px 0 0;
        color: var(--muted);
        font-size: 16px;
      }

      .today {
        color: var(--muted);
        font-size: 13px;
        text-align: right;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 400px;
        align-items: start;
        gap: 28px;
      }

      .catalog-head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 14px;
      }

      .catalog-head h2 {
        margin: 0;
        font-size: 21px;
      }

      .catalog-head span {
        color: var(--muted);
        font-size: 13px;
      }

      .items {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
      }

      .item-card {
        display: flex;
        min-height: 196px;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--card);
        box-shadow: 0 8px 20px rgba(42, 33, 22, 0.05);
      }

      .item-visual {
        display: flex;
        align-items: end;
        flex: 0 0 78px;
        padding: 10px 8px;
        background:
          linear-gradient(160deg, rgba(255, 255, 255, 0.34), transparent 45%),
          var(--swatch);
      }

      .item-visual span {
        color: rgba(255, 255, 255, 0.92);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        writing-mode: vertical-rl;
        transform: rotate(180deg);
      }

      .item-body {
        display: flex;
        flex: 1;
        flex-direction: column;
        padding: 14px 15px 13px;
      }

      .item-topline {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .brand {
        color: var(--accent-dark);
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }

      code {
        padding: 2px 6px;
        border: 1px solid var(--line);
        border-radius: 6px;
        background: #f2ebde;
        color: var(--muted);
        font-size: 10px;
      }

      .item-card h3 {
        margin: 8px 0 10px;
        font-size: 16px;
        line-height: 1.25;
      }

      .item-facts {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin: 0 0 12px;
      }

      .item-facts div { min-width: 0; }

      dt {
        color: var(--muted);
        font-size: 10px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      dd {
        margin: 1px 0 0;
        overflow: hidden;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .item-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: auto;
      }

      .item-bottom strong { font-size: 18px; }

      .badge {
        padding: 3px 8px;
        border-radius: 999px;
        background: #e5eedf;
        color: #3e5a35;
        font-size: 10px;
        font-weight: 700;
        white-space: nowrap;
      }

      aside.chat-column {
        position: sticky;
        top: 20px;
        display: grid;
        gap: 14px;
      }

      .chat-card {
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--card);
        padding: 16px;
        box-shadow: 0 12px 30px rgba(42, 33, 22, 0.08);
      }

      .chat-card .note {
        margin: 0 0 12px;
        color: var(--muted);
        font-size: 13px;
      }

      aiconnect-chat {
        --aic-inline-height: 610px;
      }

      .hint {
        border: 1px dashed var(--line);
        border-radius: 14px;
        padding: 12px 14px;
        color: var(--muted);
        font-size: 12px;
      }

      .hint strong { color: var(--ink); }

      footer {
        margin-top: 34px;
        padding-top: 16px;
        border-top: 1px solid var(--line);
        color: var(--muted);
        font-size: 12px;
      }

      @media (max-width: 980px) {
        .layout { grid-template-columns: 1fr; }
        aside.chat-column { position: static; order: -1; }
      }

      @media (max-width: 620px) {
        .items { grid-template-columns: 1fr; }
        .shell { padding: 20px 14px 48px; }
        header.top p.lead { font-size: 15px; }
        .item-card { min-height: 176px; }
      }
    </style>
  </head>
  <body>
    <div class="shell">
      <header class="top">
        <div>
          <p class="eyebrow">Vintage Shop Demo × TensorPass</p>
          <h1>Stare rzeczy,<br />nowe historie.</h1>
          <p class="lead">
            Dwanaście przykładowych rzeczy vintage z katalogu w kodzie. Czat dobiera je przez
            własny serwer MCP i odpowiada na Twoim koncie AI — bez klucza dostawcy w tej stronie.
          </p>
        </div>
        <div class="today">Demo • dane przykładowe<br />bez prawdziwej bazy Kamochi</div>
      </header>

      <main class="layout">
        <section aria-labelledby="catalog-title">
          <div class="catalog-head">
            <h2 id="catalog-title">Dostępne rzeczy</h2>
            <span>${ITEMS.length} pozycji • ceny w PLN</span>
          </div>
          <div class="items">${items}
          </div>
        </section>

        <aside class="chat-column" aria-label="Asystent AI Connect">
          <div class="chat-card">
            <p class="note">
              Zapytaj o markę, rozmiar i budżet. Asystent najpierw przeszuka katalog narzędziem
              <code>search_items</code>, a szczegóły potwierdzi przez <code>get_item</code>.
            </p>
            <aiconnect-chat
              variant="inline"
              mcp="/api/mcp"
              heading="Pomocnik vintage"
              intro="Napisz, czego szukasz, a sprawdzę to w katalogu sklepu."
              placeholder="np. bluza Nike w rozmiarze M do 200 zł"
              credit
              system="${escapeHtml(SYSTEM_PROMPT)}"
              suggestions="${suggestions}"
              tool-labels="${toolLabels}"
            ></aiconnect-chat>
          </div>
          <div class="hint">
            <strong>Jak to działa:</strong> strona trzyma tylko dane katalogu i definicje narzędzi MCP.
            Odpowiedź generuje AI odwiedzającego (AI Wallet lub konto TensorPass), a narzędzia wykonuje
            ten serwer na <code>/api/mcp</code>.
          </div>
        </aside>
      </main>

      <footer>
        Projekt demo do aplikacji o pracę w TensorPass. Dane przykładowe w <code>src/catalog.ts</code>;
        brak logowania, płatności i prawdziwych danych sklepu.
      </footer>
    </div>
  </body>
</html>
`;
}
