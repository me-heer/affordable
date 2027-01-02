'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../src/core/price.js');
const { parsePrice, roundUpPrice } = globalThis.Affordable;

test('parses single prices in every supported currency form', () => {
  const cases = [
    ['₹1,29,900', undefined, { amount: 129900, currency: 'INR' }],
    ['₹ 1,299.00', undefined, { amount: 1299, currency: 'INR' }],
    ['₹\u00A01,299.00', undefined, { amount: 1299, currency: 'INR' }],
    ['499 ₹', undefined, { amount: 499, currency: 'INR' }],
    ['Rs. 549', undefined, { amount: 549, currency: 'INR' }],
    ['Rs 549', undefined, { amount: 549, currency: 'INR' }],
    ['INR 1,299', undefined, { amount: 1299, currency: 'INR' }],
    ['$1,299.99', undefined, { amount: 1299.99, currency: 'USD' }],
    ['US $12.34', undefined, { amount: 12.34, currency: 'USD' }],
    ['US$12', undefined, { amount: 12, currency: 'USD' }],
    ['C $10', undefined, { amount: 10, currency: 'CAD' }],
    ['A$10', undefined, { amount: 10, currency: 'AUD' }],
    ['£12.99', undefined, { amount: 12.99, currency: 'GBP' }],
    ['12,99 €', undefined, { amount: 12.99, currency: 'EUR' }],
    ['1.299,00 €', undefined, { amount: 1299, currency: 'EUR' }],
    ['€1,299', undefined, { amount: 1299, currency: 'EUR' }],
    ['1.299 €', undefined, { amount: 1299, currency: 'EUR' }],
    ['R 1,299', undefined, { amount: 1299, currency: 'ZAR' }],
    ['R499', undefined, { amount: 499, currency: 'ZAR' }],
    ['AED 99.00', undefined, { amount: 99, currency: 'AED' }],
    ['S$12.90', undefined, { amount: 12.9, currency: 'SGD' }],
    ["CHF 1'299.00", undefined, { amount: 1299, currency: 'CHF' }],
    ['1 299,99 zł', undefined, { amount: 1299.99, currency: 'PLN' }],
    ['1\u202F299,99\u00A0zł', undefined, { amount: 1299.99, currency: 'PLN' }],
    ['1 299 kr', undefined, { amount: 1299, currency: 'SEK' }],
    ['¥1,299', undefined, { amount: 1299, currency: 'JPY' }],
    ['￥1,299', undefined, { amount: 1299, currency: 'JPY' }],
    ['1,299円', undefined, { amount: 1299, currency: 'JPY' }],
    ['1,299 円', undefined, { amount: 1299, currency: 'JPY' }],
    ['RM 12.90', undefined, { amount: 12.9, currency: 'MYR' }],
    ['Rp 1.299.000', undefined, { amount: 1299000, currency: 'IDR' }],
    ['฿1,299', undefined, { amount: 1299, currency: 'THB' }],
    ['1.299 ₫', undefined, { amount: 1299, currency: 'VND' }],
    ['₱1,299', undefined, { amount: 1299, currency: 'PHP' }],
    ['₩1,299', undefined, { amount: 1299, currency: 'KRW' }],
    ['R$ 1.299,90', undefined, { amount: 1299.9, currency: 'BRL' }],
    ['MX$100', undefined, { amount: 100, currency: 'MXN' }],
  ];
  for (const [text, options, expected] of cases) {
    const result = parsePrice(text, options);
    assert.deepStrictEqual(result, expected, JSON.stringify(text));
    assert.equal('upper' in result, false, `single price ${JSON.stringify(text)} has no upper`);
  }
});

test('parses price ranges and inherits a missing side currency', () => {
  const cases = [
    ['₹499 - ₹999', undefined, { amount: 499, upper: 999, currency: 'INR' }],
    ['₹499-₹999', undefined, { amount: 499, upper: 999, currency: 'INR' }],
    ['$10.00 to $20.00', undefined, { amount: 10, upper: 20, currency: 'USD' }],
    ['$10 – $20', undefined, { amount: 10, upper: 20, currency: 'USD' }],
    ['$10 - $20', undefined, { amount: 10, upper: 20, currency: 'USD' }],
    ['$10 - 20', undefined, { amount: 10, upper: 20, currency: 'USD' }],
    ['10 - $20', undefined, { amount: 10, upper: 20, currency: 'USD' }],
    ['10 - 20', { bare: true, currency: 'USD' }, { amount: 10, upper: 20, currency: 'USD' }],
  ];
  for (const [text, options, expected] of cases) {
    assert.deepStrictEqual(parsePrice(text, options), expected, JSON.stringify(text));
  }
  assert.equal(parsePrice('₹10 - $20'), null);
  assert.equal(parsePrice('10 - 20'), null);
});

test('accepts only the allowed wrapping words', () => {
  const accepted = [
    ['From ₹499', { amount: 499, currency: 'INR' }],
    ['Starting at ₹499', { amount: 499, currency: 'INR' }],
    ['Starting from ₹499', { amount: 499, currency: 'INR' }],
    ['₹499 onwards', { amount: 499, currency: 'INR' }],
    ['Now $10', { amount: 10, currency: 'USD' }],
    ['Price: ₹499', { amount: 499, currency: 'INR' }],
    ['Price ₹499', { amount: 499, currency: 'INR' }],
    ['Sale price: ₹499', { amount: 499, currency: 'INR' }],
    ['Current price ₹499', { amount: 499, currency: 'INR' }],
    ['From ₹499 onwards', { amount: 499, currency: 'INR' }],
  ];
  for (const [text, expected] of accepted) {
    assert.deepStrictEqual(parsePrice(text), expected, JSON.stringify(text));
  }
  for (const text of ['MRP ₹499', 'MRP: ₹499', '₹499 MRP', 'M.R.P. ₹499']) {
    assert.equal(parsePrice(text), null, JSON.stringify(text));
  }
});

test('uses the site currency and decimal options', () => {
  const cases = [
    ['$10', { currency: 'AUD' }, { amount: 10, currency: 'AUD' }],
    ['$10', { currency: 'CAD' }, { amount: 10, currency: 'CAD' }],
    ['$10', { currency: 'INR' }, { amount: 10, currency: 'USD' }],
    ['$10', { currency: 'USD' }, { amount: 10, currency: 'USD' }],
    ['¥100', { currency: 'CNY' }, { amount: 100, currency: 'CNY' }],
    ['¥100', { currency: 'JPY' }, { amount: 100, currency: 'JPY' }],
    ['¥100', { currency: 'USD' }, { amount: 100, currency: 'JPY' }],
    ['1 299 kr', { currency: 'NOK' }, { amount: 1299, currency: 'NOK' }],
    ['1 299 kr', { currency: 'DKK' }, { amount: 1299, currency: 'DKK' }],
    ['1 299 kr', { currency: 'USD' }, { amount: 1299, currency: 'SEK' }],
    ['R 100', { currency: 'ZAR' }, { amount: 100, currency: 'ZAR' }],
    ['$1.234', { decimal: '.' }, { amount: 1.234, currency: 'USD' }],
    ['$1.234', { decimal: ',' }, { amount: 1234, currency: 'USD' }],
    ['$1.234', undefined, { amount: 1234, currency: 'USD' }],
    ['$1,234', { decimal: ',' }, { amount: 1.234, currency: 'USD' }],
    ['$1,234', { decimal: '.' }, { amount: 1234, currency: 'USD' }],
    ['$1,234', undefined, { amount: 1234, currency: 'USD' }],
    ['€1.234,56', { decimal: '.' }, { amount: 1234.56, currency: 'EUR' }],
    ['1299', { currency: 'INR', bare: true }, { amount: 1299, currency: 'INR' }],
    ['1299', { currency: 'INR' }, null],
    ['4.5', { currency: 'USD', bare: true }, { amount: 4.5, currency: 'USD' }],
    ['4.5', { currency: 'USD' }, null],
    ['1299', { bare: true }, null],
  ];
  for (const [text, options, expected] of cases) {
    assert.deepStrictEqual(parsePrice(text, options), expected, `${JSON.stringify(text)} ${JSON.stringify(options)}`);
  }
});

test('rejects text that is not exactly one price or range', () => {
  const rejects = [
    '',
    '   ',
    '4.5',
    '1,234 ratings',
    '50% off',
    '₹500 off',
    'Save ₹500',
    '₹500/month',
    '$0.20/ounce',
    '₹499 ₹999',
    '-₹500',
    '₹-500',
    '+91 98765 43210',
    '555-123-4567',
    '(555) 123-4567',
    'RAM 8 GB',
    'R2-D2',
    '₹0',
    '$0.00',
    '0',
    'MRP ₹499',
    'Price 4.5',
    '₹499 ₹1,000',
    '₹1,299.00 USD',
  ];
  for (const text of rejects) {
    assert.equal(parsePrice(text), null, JSON.stringify(text));
  }
  assert.equal(parsePrice(null), null);
  assert.equal(parsePrice(undefined), null);
  assert.deepStrictEqual(parsePrice('₹499', null), { amount: 499, currency: 'INR' });
});

test('rounds prices up by the stricter-price rule without float noise', () => {
  const cases = [
    [19.99, 20],
    [999, 1000],
    [129900, 130000],
    [1250, 1250],
    [99, 99],
    [1099, 1100],
    [199.9, 200],
    [10, 10],
    [100, 100],
    [1.99, 1.99],
    [12.34, 12.34],
  ];
  for (const [input, expected] of cases) {
    const result = roundUpPrice(input);
    assert.equal(typeof result, 'number');
    assert.strictEqual(result, expected, `${input} -> ${result}`);
  }
});
