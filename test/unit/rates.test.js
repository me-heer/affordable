'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createFakeChrome } = require('../../test-utils/fake-chrome.js');

require('../../src/core/price.js');
require('../../src/core/rates.js');
const { parsePrice, convert, FALLBACK_RATES, loadRates, refreshRates } = globalThis.Affordable;

const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const DAY_MS = 24 * 60 * 60 * 1000;

function approx(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-9, message || `${actual} != ${expected}`);
}

test('convert handles identity, empty target, and missing rates', () => {
  const rates = { USD: 1, INR: 80, EUR: 0.8 };
  assert.equal(convert(100, 'USD', 'USD', rates), 100);
  assert.equal(convert(100, 'usd', 'USD', null), 100);
  assert.equal(convert(100, 'USD', '', rates), 100);
  assert.equal(convert(100, 'INR', '', null), 100);
  assert.equal(convert(100, 'USD', 'INR', rates), 8000);
  approx(convert(8000, 'INR', 'USD', rates), 100);
  approx(convert(100, 'USD', 'EUR', rates), 80);
  approx(convert(100, 'EUR', 'INR', rates), 10000);

  assert.equal(convert(100, 'USD', 'GBP', rates), null);
  assert.equal(convert(100, 'GBP', 'USD', rates), null);
  assert.equal(convert(100, 'USD', 'INR', {}), null);
  assert.equal(convert(100, 'USD', 'INR', null), null);
  assert.equal(convert(100, 'USD', 'INR', { USD: 1, INR: 0 }), null);
  assert.equal(convert(100, 'USD', 'INR', { USD: 1, INR: Number.NaN }), null);
});

test('FALLBACK_RATES is a positive dated snapshot covering every parsePrice currency', () => {
  assert.equal(FALLBACK_RATES.USD, 1);
  assert.equal(FALLBACK_RATES.INR, 93.627083);
  assert.equal(FALLBACK_RATES.EUR, 0.945885);
  assert.ok(Object.keys(FALLBACK_RATES).length > 150);
  for (const [code, value] of Object.entries(FALLBACK_RATES)) {
    assert.match(code, /^[A-Z]{3}$/);
    assert.ok(typeof value === 'number' && Number.isFinite(value) && value > 0, code);
  }

  const priceCases = [
    ['₹1', undefined], ['$1', undefined], ['C $1', undefined], ['A$1', undefined],
    ['S$1', undefined], ['MX$1', undefined], ['R$1', undefined], ['£1', undefined],
    ['€1', undefined], ['¥1', undefined], ['1 kr', undefined], ['R 1', undefined],
    ['AED 1', undefined], ['CHF 1', undefined], ['RM 1', undefined], ['Rp 1', undefined],
    ['1 zł', undefined], ['1 円', undefined], ['฿1', undefined], ['1 ₫', undefined],
    ['₱1', undefined], ['₩1', undefined], ['1 USD', undefined], ['€1', undefined],
    ['¥1', { currency: 'CNY' }], ['1 kr', { currency: 'NOK' }], ['$1', { currency: 'AUD' }],
    ['1', { currency: 'BRL', bare: true }],
  ];
  for (const [text, options] of priceCases) {
    const parsed = parsePrice(text, options);
    assert.ok(parsed, JSON.stringify(text));
    assert.ok(FALLBACK_RATES[parsed.currency] > 0, `${text} -> ${parsed.currency}`);
  }
  for (const code of Object.keys(FALLBACK_RATES)) {
    assert.deepStrictEqual(parsePrice('1', { currency: code, bare: true }), { amount: 1, currency: code }, code);
  }
});

test('loadRates returns cached rates or falls back when missing or invalid', async (t) => {
  const fake = createFakeChrome({ local: { rates: { rates: { USD: 1, INR: 80 }, fetchedAt: 123 } } });
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  assert.deepStrictEqual(await loadRates(), { USD: 1, INR: 80 });

  fake.store.local.rates = { rates: { USD: 1, INR: -1 }, fetchedAt: 123 };
  assert.deepStrictEqual(await loadRates(), FALLBACK_RATES);

  delete fake.store.local.rates;
  fake.setFailure('local', 'unavailable');
  assert.deepStrictEqual(await loadRates(), FALLBACK_RATES);
});

test('refreshRates skips fetching while the cache is fresh', async (t) => {
  const fake = createFakeChrome({ local: { rates: { rates: { USD: 1, INR: 80 }, fetchedAt: Date.now() - 60 * 1000 } } });
  globalThis.chrome = fake.chrome;
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error('should not fetch');
  };
  t.after(() => {
    delete globalThis.chrome;
    globalThis.fetch = originalFetch;
  });

  assert.deepStrictEqual(await refreshRates(), { USD: 1, INR: 80 });
  assert.equal(fetchCalls, 0);
});

test('refreshRates fetches and caches rates older than a day', async (t) => {
  const fetchedAt = Date.now() - 25 * 60 * 60 * 1000;
  const fake = createFakeChrome({ local: { rates: { rates: { USD: 1, INR: 80 }, fetchedAt } } });
  globalThis.chrome = fake.chrome;
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(url);
    return {
      ok: true,
      json: async () => ({ result: 'success', base_code: 'USD', rates: { USD: 1, INR: 90 } }),
    };
  };
  t.after(() => {
    delete globalThis.chrome;
    globalThis.fetch = originalFetch;
  });

  const before = Date.now();
  const rates = await refreshRates();
  const after = Date.now();
  assert.deepStrictEqual(urls, [RATES_URL]);
  assert.deepStrictEqual(rates, { USD: 1, INR: 90 });
  assert.deepStrictEqual(fake.store.local.rates.rates, { USD: 1, INR: 90 });
  assert.ok(fake.store.local.rates.fetchedAt >= before);
  assert.ok(fake.store.local.rates.fetchedAt <= after);
});

test('refreshRates fetches when there is no cache', async (t) => {
  const fake = createFakeChrome();
  globalThis.chrome = fake.chrome;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ result: 'success', base_code: 'USD', rates: { USD: 1, EUR: 0.9 } }),
  });
  t.after(() => {
    delete globalThis.chrome;
    globalThis.fetch = originalFetch;
  });

  assert.deepStrictEqual(await refreshRates(), { USD: 1, EUR: 0.9 });
  assert.deepStrictEqual(fake.store.local.rates.rates, { USD: 1, EUR: 0.9 });
});

test('refreshRates keeps existing rates on every failure', async (t) => {
  const stale = { rates: { USD: 1, INR: 80 }, fetchedAt: Date.now() - 2 * DAY_MS };
  const fake = createFakeChrome({ local: { rates: structuredClone(stale) } });
  globalThis.chrome = fake.chrome;
  const originalFetch = globalThis.fetch;
  t.after(() => {
    delete globalThis.chrome;
    globalThis.fetch = originalFetch;
  });

  const failedResponses = [
    async () => ({ ok: false, json: async () => ({}) }),
    async () => ({ ok: true, json: async () => ({ result: 'error', rates: { USD: 1, INR: 90 } }) }),
    async () => ({ ok: true, json: async () => ({ result: 'success', base_code: 'EUR', rates: { USD: 1, INR: 90 } }) }),
    async () => ({ ok: true, json: async () => ({ result: 'success', base_code: 'USD', rates: { USD: 1, INR: -5 } }) }),
    async () => ({ ok: true, json: async () => ({ result: 'success', base_code: 'USD', rates: 'nope' }) }),
    async () => { throw new Error('offline'); },
  ];

  for (const fakeFetch of failedResponses) {
    fake.store.local.rates = structuredClone(stale);
    globalThis.fetch = fakeFetch;
    assert.deepStrictEqual(await refreshRates(), stale.rates);
    assert.deepStrictEqual(fake.store.local.rates, stale);
  }

  globalThis.fetch = failedResponses[0];
  fake.store.local.rates = undefined;
  assert.deepStrictEqual(await refreshRates(), FALLBACK_RATES);
});
