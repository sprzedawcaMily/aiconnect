// Sample vintage catalog and the two read-only MCP tools the demo exposes to the chat.
// Everything here is fictional demo data kept in code; there is no Kamochi database or live store data.

export interface Item {
  id: string;
  title: string;
  brand: string;
  size: string;
  price: number;
  currency: 'PLN';
  condition: string;
  color: string;
  category: string;
  available: boolean;
}

export const ITEMS: readonly Item[] = [
  {
    id: 'vnt-001',
    title: 'Bluza zip Duck Active',
    brand: 'Carhartt',
    size: 'L',
    price: 189,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Brązowy',
    category: 'Bluzy',
    available: true,
  },
  {
    id: 'vnt-002',
    title: 'Kurtka wiatrówka Swoosh 90s',
    brand: 'Nike',
    size: 'M',
    price: 149,
    currency: 'PLN',
    condition: 'Dobry',
    color: 'Granatowy',
    category: 'Kurtki',
    available: true,
  },
  {
    id: 'vnt-003',
    title: 'Jeansy 501',
    brand: "Levi's",
    size: 'W32',
    price: 129,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Niebieski',
    category: 'Spodnie',
    available: true,
  },
  {
    id: 'vnt-004',
    title: 'Bluza treningowa z trzema paskami',
    brand: 'Adidas',
    size: 'S',
    price: 119,
    currency: 'PLN',
    condition: 'Dobry',
    color: 'Czerwony',
    category: 'Bluzy',
    available: true,
  },
  {
    id: 'vnt-005',
    title: 'Torba crossbody',
    brand: 'Tommy Hilfiger',
    size: 'One size',
    price: 59,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Beżowy',
    category: 'Akcesoria',
    available: true,
  },
  {
    id: 'vnt-006',
    title: 'Jeansy Texas',
    brand: 'Wrangler',
    size: 'W34',
    price: 99,
    currency: 'PLN',
    condition: 'Dobry',
    color: 'Czarny',
    category: 'Spodnie',
    available: true,
  },
  {
    id: 'vnt-007',
    title: 'Bluza z haftem',
    brand: 'Fila',
    size: 'M',
    price: 139,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Kremowy',
    category: 'Bluzy',
    available: true,
  },
  {
    id: 'vnt-008',
    title: 'Spodnie robocze 874',
    brand: 'Dickies',
    size: 'W30',
    price: 109,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Khaki',
    category: 'Spodnie',
    available: true,
  },
  {
    id: 'vnt-009',
    title: 'T-shirt z nadrukiem',
    brand: 'Stüssy',
    size: 'L',
    price: 159,
    currency: 'PLN',
    condition: 'Dobry',
    color: 'Czarny',
    category: 'T-shirty',
    available: true,
  },
  {
    id: 'vnt-010',
    title: 'Bluza Reverse Weave',
    brand: 'Champion',
    size: 'XL',
    price: 169,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Szary',
    category: 'Bluzy',
    available: true,
  },
  {
    id: 'vnt-011',
    title: 'Buty 550',
    brand: 'New Balance',
    size: '42',
    price: 199,
    currency: 'PLN',
    condition: 'Dobry',
    color: 'Biały',
    category: 'Buty',
    available: true,
  },
  {
    id: 'vnt-012',
    title: 'Polar fleece',
    brand: 'The North Face',
    size: 'S',
    price: 179,
    currency: 'PLN',
    condition: 'Bardzo dobry',
    color: 'Zielony',
    category: 'Bluzy',
    available: true,
  },
];

export const SEARCH_ITEMS = 'search_items';
export const GET_ITEM = 'get_item';

export const ITEM_TOOLS = [
  {
    name: SEARCH_ITEMS,
    description:
      'Search the vintage shop catalog by optional brand, size and maximum price in PLN. '
      + 'With no arguments it lists every item. Use it before recommending any item or quoting a price, '
      + 'size or availability.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        brand: {
          type: 'string' as const,
          description: 'Brand name to look for, for example Nike or Carhartt. Leave it out for any brand.',
        },
        size: {
          type: 'string' as const,
          description: 'Exact size label, for example M, L, W32, 42 or One size. Leave it out for any size.',
        },
        maxPrice: {
          type: 'number' as const,
          description: 'Maximum price in PLN, for example 150. Leave it out for any price.',
        },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: GET_ITEM,
    description:
      'Get all details of one catalog item by its exact id, for example vnt-002. '
      + 'Use it to confirm the price, condition, size and availability of a specific item found by search_items.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        id: {
          type: 'string' as const,
          description: 'Exact item id from search_items, for example vnt-002.',
        },
      },
      required: ['id'],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

// The model may send a number as text, so numeric strings count; anything else is an error it can correct.
export function readMaxPrice(value: unknown): { maxPrice: number } | { error: string } {
  if (value === undefined || value === null) {
    return { maxPrice: Number.POSITIVE_INFINITY };
  }
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number === 'number' && Number.isFinite(number) && number >= 0) {
    return { maxPrice: number };
  }
  return {
    error: 'maxPrice must be a non-negative number of PLN, such as 150, or left out. '
      + `It was ${JSON.stringify(value)}.`,
  };
}

function normalizeSize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function searchItems(args: Record<string, unknown>): { items: Item[] } | { error: string } {
  const limit = readMaxPrice(args.maxPrice);
  if ('error' in limit) {
    return limit;
  }
  const brand = typeof args.brand === 'string' ? args.brand.trim().toLowerCase() : '';
  const size = typeof args.size === 'string' ? normalizeSize(args.size) : '';
  const items = ITEMS.filter((item) => {
    if (!item.available) {
      return false;
    }
    if (brand && !item.brand.toLowerCase().includes(brand)) {
      return false;
    }
    if (size && normalizeSize(item.size) !== size) {
      return false;
    }
    return item.price <= limit.maxPrice;
  });
  return { items };
}

export function getItem(id: unknown): { item: Item } | { error: string } {
  if (typeof id !== 'string' || id.trim() === '') {
    return { error: 'id must be an item id from search_items, such as vnt-002.' };
  }
  const wanted = id.trim().toLowerCase();
  const item = ITEMS.find((entry) => entry.id.toLowerCase() === wanted);
  if (!item) {
    return { error: `No item with id ${JSON.stringify(id.trim())}. Use search_items to find valid ids.` };
  }
  return { item };
}
