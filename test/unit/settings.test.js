'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createFakeChrome } = require('../../test-utils/fake-chrome.js');

require('../../src/core/settings.js');
const { DEFAULTS, normaliseSettings, loadSettings, saveSettings, onSettingsChange } = globalThis.Affordable;

const expectedDefaults = {
  salary: null,
  currency: '',
  workDays: 22,
  workHours: 8,
  percentageMode: false,
  hoverMode: false,
  colourCodePrices: true,
  strictPriceMode: true,
  budget: null,
  disabled: false,
  disabledSites: [],
};

test('DEFAULTS matches the settings contract', () => {
  assert.deepStrictEqual(DEFAULTS, expectedDefaults);
});

test('normaliseSettings fills defaults for missing or non-object input', () => {
  for (const raw of [undefined, null, {}, 'nonsense', 42, []]) {
    const result = normaliseSettings(raw);
    assert.deepStrictEqual(result, expectedDefaults);
    assert.notEqual(result.disabledSites, DEFAULTS.disabledSites);
  }
});

test('normaliseSettings migrates old string salary and budget values', () => {
  const cases = [
    [{ salary: '5000' }, { salary: 5000, budget: null }],
    [{ salary: '', budget: '' }, { salary: null, budget: null }],
    [{ salary: 'abc', budget: 'xyz' }, { salary: null, budget: null }],
    [{ salary: '0', budget: '-5' }, { salary: null, budget: null }],
    [{ salary: 5000, budget: '2500' }, { salary: 5000, budget: 2500 }],
    [{ budget: 0 }, { salary: null, budget: null }],
  ];
  for (const [raw, expected] of cases) {
    const result = normaliseSettings(raw);
    assert.equal(result.salary, expected.salary, JSON.stringify(raw));
    assert.equal(result.budget, expected.budget, JSON.stringify(raw));
  }
});

test('normaliseSettings gives legacy salary settings a 30 day month', () => {
  assert.equal(normaliseSettings({ salary: '5000' }).workDays, 30);
  assert.equal(normaliseSettings({ salary: 5000, workDays: undefined }).workDays, 30);
  assert.equal(normaliseSettings({ salary: 5000, workDays: null }).workDays, 30);
  assert.equal(normaliseSettings({ salary: null }).workDays, 22);
  assert.equal(normaliseSettings({}).workDays, 22);
  assert.equal(normaliseSettings({ salary: '5000', workDays: 22 }).workDays, 22);
  assert.equal(normaliseSettings({ salary: '5000', workDays: '10' }).workDays, 10);
});

test('normaliseSettings clamps schedule values and drops unknown keys', () => {
  const raw = { salary: 4000, workDays: 0, workHours: 99, currency: ' inr ', bogus: true };
  const result = normaliseSettings(raw);
  assert.equal(result.workDays, 1);
  assert.equal(result.workHours, 24);
  assert.equal(result.currency, 'INR');
  assert.equal('bogus' in result, false);
  assert.deepStrictEqual(Object.keys(result), Object.keys(DEFAULTS));

  assert.equal(normaliseSettings({ workDays: 100 }).workDays, 31);
  assert.equal(normaliseSettings({ workDays: 21.5 }).workDays, 22);
  assert.equal(normaliseSettings({ workDays: -4 }).workDays, 1);
  assert.equal(normaliseSettings({ workHours: 0 }).workHours, 1);
  assert.equal(normaliseSettings({ workHours: '12' }).workHours, 12);
  assert.equal(normaliseSettings({ workHours: 'nope' }).workHours, 8);
  assert.equal(normaliseSettings({ currency: 7 }).currency, '');
});

test('normaliseSettings handles booleans, sites, and leaves its input alone', () => {
  const raw = {
    salary: 1000,
    percentageMode: true,
    hoverMode: true,
    colourCodePrices: false,
    strictPriceMode: false,
    disabled: true,
    disabledSites: ['example.com', '', 3, null, 'shop.example'],
  };
  const snapshot = structuredClone(raw);
  const result = normaliseSettings(raw);
  assert.equal(result.percentageMode, true);
  assert.equal(result.hoverMode, true);
  assert.equal(result.colourCodePrices, false);
  assert.equal(result.strictPriceMode, false);
  assert.equal(result.disabled, true);
  assert.deepStrictEqual(result.disabledSites, ['example.com', 'shop.example']);
  assert.deepStrictEqual(raw, snapshot);

  const wrongTypes = normaliseSettings({ percentageMode: 'yes', disabledSites: 'example.com' });
  assert.equal(wrongTypes.percentageMode, false);
  assert.deepStrictEqual(wrongTypes.disabledSites, []);

  const first = normaliseSettings({});
  first.disabledSites.push('x.com');
  assert.deepStrictEqual(normaliseSettings({}).disabledSites, []);
});

test('loadSettings reads normalised settings from sync storage', async (t) => {
  const fake = createFakeChrome();
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  assert.deepStrictEqual(await loadSettings(), expectedDefaults);

  fake.store.sync.settings = { salary: '5000' };
  const loaded = await loadSettings();
  assert.equal(loaded.salary, 5000);
  assert.equal(loaded.workDays, 30);
  assert.equal(loaded.workHours, 8);
});

test('saveSettings reads, merges, normalises, writes, and returns the result', async (t) => {
  const fake = createFakeChrome({ sync: { settings: { salary: '5000' } } });
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  const saved = await saveSettings({ hoverMode: true, bogus: 'drop me' });
  assert.equal(saved.salary, 5000);
  assert.equal(saved.workDays, 30);
  assert.equal(saved.hoverMode, true);
  assert.equal('bogus' in saved, false);
  assert.deepStrictEqual(fake.store.sync.settings, saved);

  const updated = await saveSettings({
    salary: '7500',
    budget: '',
    workDays: '40',
    workHours: 0,
    currency: 'inr',
    disabledSites: ['a.com', '', 5],
  });
  assert.equal(updated.salary, 7500);
  assert.equal(updated.budget, null);
  assert.equal(updated.workDays, 31);
  assert.equal(updated.workHours, 1);
  assert.equal(updated.currency, 'INR');
  assert.deepStrictEqual(updated.disabledSites, ['a.com']);
  assert.equal(updated.hoverMode, true);
  assert.deepStrictEqual(fake.store.sync.settings, updated);
});

test('concurrent saveSettings patches are serialised', async (t) => {
  const fake = createFakeChrome();
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  const first = saveSettings({ salary: 1000 });
  const second = saveSettings({ percentageMode: true });
  const [firstResult, secondResult] = await Promise.all([first, second]);

  assert.equal(firstResult.salary, 1000);
  assert.equal(firstResult.percentageMode, false);
  assert.equal(secondResult.salary, 1000);
  assert.equal(secondResult.percentageMode, true);
  assert.equal(fake.store.sync.settings.salary, 1000);
  assert.equal(fake.store.sync.settings.percentageMode, true);
});

test('saveSettings rejects on a storage error and keeps working afterwards', async (t) => {
  const fake = createFakeChrome({ sync: { settings: { salary: 5000 } } });
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  fake.setFailure('sync', 'QUOTA_BYTES limit exceeded');
  await assert.rejects(saveSettings({ salary: 9000 }), /QUOTA_BYTES/);
  assert.equal(fake.store.sync.settings.salary, 5000);

  fake.clearFailure('sync');
  const saved = await saveSettings({ salary: 9000 });
  assert.equal(saved.salary, 9000);
  assert.equal(fake.store.sync.settings.salary, 9000);
});

test('onSettingsChange normalises sync changes and can be unsubscribed', async (t) => {
  const fake = createFakeChrome();
  globalThis.chrome = fake.chrome;
  t.after(() => { delete globalThis.chrome; });

  const seen = [];
  const unsubscribe = onSettingsChange((settings) => seen.push(settings));
  assert.equal(fake.listenerCount(), 1);

  await new Promise((resolve, reject) => {
    fake.chrome.storage.sync.set({ settings: { salary: '7000', workDays: 5, unknown: 1 } }, (result) => {
      if (fake.chrome.runtime.lastError) reject(new Error(fake.chrome.runtime.lastError.message));
      else resolve(result);
    });
  });

  assert.equal(seen.length, 1);
  assert.equal(seen[0].salary, 7000);
  assert.equal(seen[0].workDays, 5);
  assert.equal(seen[0].currency, '');
  assert.equal('unknown' in seen[0], false);

  fake.fireChange('local', { settings: { newValue: { salary: 1 } } });
  fake.fireChange('sync', { other: { newValue: { salary: 1 } } });
  assert.equal(seen.length, 1);

  unsubscribe();
  assert.equal(fake.listenerCount(), 0);
  unsubscribe();
  await new Promise((resolve) => fake.chrome.storage.sync.set({ settings: { salary: 8000 } }, resolve));
  assert.equal(seen.length, 1);
});

test('onSettingsChange is a safe no-op without chrome storage events', () => {
  delete globalThis.chrome;
  const unsubscribe = onSettingsChange(() => {});
  assert.equal(typeof unsubscribe, 'function');
  unsubscribe();
});
