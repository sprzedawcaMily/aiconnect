// Tests for the vintage catalog and its two read-only MCP tools: search_items and get_item.

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GET_ITEM,
  ITEM_TOOLS,
  ITEMS,
  SEARCH_ITEMS,
  getItem,
  readMaxPrice,
  searchItems,
} from '../src/catalog.ts';

test('the sample catalog has twelve items with the fields the page and chat need', () => {
  assert.equal(ITEMS.length, 12);
  assert.equal(new Set(ITEMS.map((item) => item.id)).size, 12);
  for (const item of ITEMS) {
    for (const field of ['id', 'title', 'brand', 'size', 'condition', 'color', 'category'] as const) {
      assert.equal(typeof item[field], 'string');
      assert.notEqual(item[field], '');
    }
    assert.equal(typeof item.price, 'number');
    assert.equal(item.currency, 'PLN');
    assert.equal(typeof item.available, 'boolean');
  }
});

test('MCP exposes search_items and get_item as read-only tools', () => {
  assert.deepEqual(ITEM_TOOLS.map((tool) => tool.name), [SEARCH_ITEMS, GET_ITEM]);
  for (const tool of ITEM_TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.openWorldHint, false);
  }
  const search = ITEM_TOOLS.find((tool) => tool.name === SEARCH_ITEMS);
  assert.deepEqual(Object.keys(search?.inputSchema.properties ?? {}), ['brand', 'size', 'maxPrice']);
  const get = ITEM_TOOLS.find((tool) => tool.name === GET_ITEM);
  assert.deepEqual(get?.inputSchema.required, ['id']);
});

test('search_items with no filters lists the whole catalog', () => {
  const found = searchItems({});
  assert.ok('items' in found);
  assert.equal(found.items.length, 12);
});

test('search_items filters by brand, size and maximum price, alone and together', () => {
  const byBrand = searchItems({ brand: 'nike' });
  assert.ok('items' in byBrand && byBrand.items.every((item) => item.brand === 'Nike'));
  assert.deepEqual(byBrand.items.map((item) => item.id), ['vnt-002']);

  const bySize = searchItems({ size: ' m ' });
  assert.ok('items' in bySize);
  assert.deepEqual(bySize.items.map((item) => item.id).sort(), ['vnt-002', 'vnt-007']);

  const byPrice = searchItems({ maxPrice: 100 });
  assert.ok('items' in byPrice);
  assert.deepEqual(byPrice.items.map((item) => item.id), ['vnt-005', 'vnt-006']);

  const combined = searchItems({ brand: 'Nike', size: 'M', maxPrice: 200 });
  assert.ok('items' in combined);
  assert.deepEqual(combined.items.map((item) => item.id), ['vnt-002']);
});

test('search_items accepts a numeric string for maxPrice and rejects a non-number', () => {
  assert.ok('items' in searchItems({ maxPrice: '100' }));
  assert.equal((searchItems({ maxPrice: '100' }) as { items: unknown[] }).items.length, 2);
  for (const bad of ['100 zł', 'abc', -1, Number.NaN, true, [100]]) {
    const result = readMaxPrice(bad);
    assert.ok('error' in result, JSON.stringify(bad));
    assert.match(result.error, /^maxPrice must be a non-negative number/);
  }
  assert.ok('error' in searchItems({ maxPrice: 'dużo' }));
});

test('get_item returns one item by exact id and an error for an unknown or empty id', () => {
  const found = getItem('vnt-002');
  assert.ok('item' in found);
  assert.equal(found.item.brand, 'Nike');
  assert.equal(found.item.price, 149);
  assert.equal(found.item.size, 'M');

  for (const bad of ['vnt-999', '', null, 2]) {
    const result = getItem(bad);
    assert.ok('error' in result, JSON.stringify(bad));
  }
});
