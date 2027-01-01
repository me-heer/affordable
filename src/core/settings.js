globalThis.Affordable ??= {};
(function () {
  'use strict';

  const STORAGE_KEY = 'settings';

  const DEFAULTS = Object.freeze({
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
    disabledSites: Object.freeze([]),
  });

  function positiveNumberOrNull(value) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return null;
      value = Number(trimmed);
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
    return value;
  }

  function normaliseSettings(raw) {
    const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const salary = positiveNumberOrNull(input.salary);
    const budget = positiveNumberOrNull(input.budget);

    const rawWorkDays = input.workDays;
    const workDaysNumber = rawWorkDays === undefined || rawWorkDays === null || rawWorkDays === '' ? NaN : Number(rawWorkDays);
    // Settings saved before workDays existed divided by 30 days; keep their numbers unchanged.
    const workDays = Number.isNaN(workDaysNumber)
      ? salary !== null ? 30 : DEFAULTS.workDays
      : Math.min(31, Math.max(1, workDaysNumber));

    const rawWorkHours = input.workHours;
    const workHoursNumber = rawWorkHours === undefined || rawWorkHours === null || rawWorkHours === '' ? NaN : Number(rawWorkHours);
    const workHours = Number.isNaN(workHoursNumber)
      ? DEFAULTS.workHours
      : Math.min(24, Math.max(1, workHoursNumber));

    const bool = (key) => (typeof input[key] === 'boolean' ? input[key] : DEFAULTS[key]);

    return {
      salary,
      currency: typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : DEFAULTS.currency,
      workDays,
      workHours,
      percentageMode: bool('percentageMode'),
      hoverMode: bool('hoverMode'),
      colourCodePrices: bool('colourCodePrices'),
      strictPriceMode: bool('strictPriceMode'),
      budget,
      disabled: bool('disabled'),
      disabledSites: Array.isArray(input.disabledSites)
        ? input.disabledSites.filter((site) => typeof site === 'string' && site.length > 0)
        : [],
    };
  }

  function storageCall(method, argument) {
    return new Promise((resolve, reject) => {
      const area = globalThis.chrome?.storage?.sync;
      if (!area || typeof area[method] !== 'function') {
        reject(new Error('chrome.storage.sync is unavailable'));
        return;
      }
      let settled = false;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        callback(value);
      };
      try {
        const maybePromise = area[method](argument, (result) => {
          const error = globalThis.chrome?.runtime?.lastError;
          if (error) finish(reject, new Error(error.message || String(error)));
          else finish(resolve, result);
        });
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then((result) => finish(resolve, result), (error) => finish(reject, error));
        }
      } catch (error) {
        finish(reject, error);
      }
    });
  }

  async function loadSettings() {
    const items = await storageCall('get', STORAGE_KEY);
    return normaliseSettings(items && items[STORAGE_KEY]);
  }

  let saveQueue = Promise.resolve();

  function saveSettings(patch) {
    const run = async () => {
      const current = await loadSettings();
      const extra = patch && typeof patch === 'object' ? patch : {};
      const next = normaliseSettings({ ...current, ...extra });
      await storageCall('set', { [STORAGE_KEY]: next });
      return next;
    };
    const result = saveQueue.then(run, run);
    saveQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  function onSettingsChange(callback) {
    if (typeof callback !== 'function') return () => {};
    const onChanged = globalThis.chrome?.storage?.onChanged;
    if (!onChanged || typeof onChanged.addListener !== 'function') return () => {};

    const listener = (changes, areaName) => {
      if (areaName && areaName !== 'sync') return;
      const change = changes && changes[STORAGE_KEY];
      if (!change) return;
      callback(normaliseSettings(change.newValue));
    };
    onChanged.addListener(listener);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      if (typeof onChanged.removeListener === 'function') onChanged.removeListener(listener);
    };
  }

  globalThis.Affordable.DEFAULTS = DEFAULTS;
  globalThis.Affordable.normaliseSettings = normaliseSettings;
  globalThis.Affordable.loadSettings = loadSettings;
  globalThis.Affordable.saveSettings = saveSettings;
  globalThis.Affordable.onSettingsChange = onSettingsChange;
})();
