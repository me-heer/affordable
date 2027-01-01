globalThis.Affordable ??= {};
(function () {
  'use strict';

  const RATES_URL = 'https://open.er-api.com/v6/latest/USD';
  const RATES_KEY = 'rates';
  const MAX_AGE_MS = 24 * 60 * 60 * 1000;

  // Snapshot from https://open.er-api.com/v6/latest/USD, fetched 2027-01-01.
  // Rates updated Fri, 01 Jan 2027 00:02:31 +0000; values are units per 1 USD.
  const FALLBACK_RATES = Object.freeze({
    USD: 1,
    AED: 3.6725,
    AFN: 66.602606,
    ALL: 83.937463,
    AMD: 356.883883,
    ANG: 1.79,
    AOA: 925.562855,
    ARS: 1628.805,
    AUD: 1.543339,
    AWG: 1.79,
    AZN: 1.700107,
    BAM: 1.849976,
    BBD: 2,
    BDT: 125.25188,
    BGN: 1.849976,
    BHD: 0.376,
    BIF: 3014.416692,
    BMD: 1,
    BND: 1.303219,
    BOB: 11.707274,
    BRL: 5.71724,
    BSD: 1,
    BTN: 93.62686,
    BWP: 14.685673,
    BYN: 3.029126,
    BZD: 2,
    CAD: 1.444155,
    CDF: 2291.171255,
    CHF: 0.872463,
    CLF: 0.025898,
    CLP: 1023.668171,
    CNH: 6.667683,
    CNY: 6.676298,
    COP: 3464.576454,
    CRC: 445.798685,
    CUP: 24,
    CVE: 104.29719,
    CZK: 23.150422,
    DJF: 177.721,
    DKK: 7.060286,
    DOP: 61.285798,
    DZD: 140.507809,
    EGP: 53.362408,
    ERN: 15,
    ETB: 161.729101,
    EUR: 0.945885,
    FJD: 2.32809,
    FKP: 0.787725,
    FOK: 7.06028,
    GBP: 0.787727,
    GEL: 2.584189,
    GGP: 0.787725,
    GHS: 12.02132,
    GIP: 0.787725,
    GMD: 74.7772,
    GNF: 8939.802088,
    GTQ: 7.663953,
    GYD: 209.470616,
    HKD: 7.842833,
    HNL: 26.84016,
    HRK: 7.126715,
    HTG: 131.110169,
    HUF: 344.157679,
    IDR: 18496.743987,
    ILS: 3.365797,
    IMP: 0.787725,
    INR: 93.627083,
    IQD: 1513.776413,
    IRR: 2038031.25907,
    ISK: 127.445092,
    JEP: 0.787725,
    JMD: 158.228421,
    JOD: 0.709,
    JPY: 162.738457,
    KES: 130.076109,
    KGS: 87.434595,
    KHR: 4081.269322,
    KID: 1.543336,
    KMF: 465.34126,
    KRW: 1329.66746,
    KWD: 0.312347,
    KYD: 0.833333,
    KZT: 452.954818,
    LAK: 22487.9811,
    LBP: 89500,
    LKR: 333.909095,
    LRD: 161.127629,
    LSL: 18.024858,
    LYD: 6.552277,
    MAD: 10.30155,
    MDL: 18.757751,
    MGA: 4622.445164,
    MKD: 58.04321,
    MMK: 2099.945124,
    MNT: 3601.729047,
    MOP: 8.078118,
    MRU: 41.059253,
    MUR: 46.667166,
    MVR: 15.451849,
    MWK: 1740.970082,
    MXN: 20.021312,
    MYR: 4.179677,
    MZN: 63.711483,
    NAD: 18.024858,
    NGN: 1388.940184,
    NIO: 36.791467,
    NOK: 10.019691,
    NPR: 149.802976,
    NZD: 1.876492,
    OMR: 0.384497,
    PAB: 1,
    PEN: 3.502748,
    PGK: 4.530806,
    PHP: 64.326339,
    PKR: 276.208039,
    PLN: 4.197765,
    PYG: 6208.904713,
    QAR: 3.64,
    RON: 5.048753,
    RSD: 110.796832,
    RUB: 83.589797,
    RWF: 1483.313903,
    SAR: 3.75,
    SBD: 8.137898,
    SCR: 14.155548,
    SDG: 511.745251,
    SEK: 10.622289,
    SGD: 1.30322,
    SHP: 0.787725,
    SLE: 23.398007,
    SLL: 23398.00718,
    SOS: 571.300423,
    SRD: 37.337638,
    SSP: 6161.604251,
    STN: 23.174,
    SYP: 121.587464,
    SZL: 18.024858,
    THB: 34.070506,
    TJS: 9.229748,
    TMT: 3.498694,
    TND: 3.145781,
    TOP: 2.441277,
    TRY: 51.853303,
    TTD: 6.781855,
    TVD: 1.543336,
    TWD: 33.169023,
    TZS: 2808.325676,
    UAH: 45.380807,
    UGX: 4170.439408,
    UYU: 41.401986,
    UZS: 12281.980561,
    VES: 950.7704,
    VND: 26007.244699,
    VUV: 123.223661,
    WST: 2.837829,
    XAF: 620.455013,
    XCD: 2.7,
    XCG: 1.79,
    XDR: 0.753893,
    XOF: 620.455013,
    XPF: 112.873462,
    YER: 236.545377,
    ZAR: 18.019028,
    ZMW: 22.582261,
    ZWG: 2,
    ZWL: 2,
  });

  function isValidRates(rates) {
    if (!rates || typeof rates !== 'object' || Array.isArray(rates)) return false;
    const entries = Object.entries(rates);
    if (entries.length === 0) return false;
    return entries.every(([code, value]) => (
      /^[A-Z]{3}$/.test(code) && typeof value === 'number' && Number.isFinite(value) && value > 0
    ));
  }

  function convert(amount, from, to, rates) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return null;
    const source = typeof from === 'string' ? from.trim().toUpperCase() : '';
    const target = typeof to === 'string' ? to.trim().toUpperCase() : '';
    if (!target || source === target) return value;
    if (!rates || typeof rates !== 'object') return null;
    const sourceRate = rates[source];
    const targetRate = rates[target];
    if (typeof sourceRate !== 'number' || !Number.isFinite(sourceRate) || sourceRate <= 0) return null;
    if (typeof targetRate !== 'number' || !Number.isFinite(targetRate) || targetRate <= 0) return null;
    return (value / sourceRate) * targetRate;
  }

  function localCall(method, argument) {
    return new Promise((resolve, reject) => {
      const area = globalThis.chrome?.storage?.local;
      if (!area || typeof area[method] !== 'function') {
        reject(new Error('chrome.storage.local is unavailable'));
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

  async function readCache() {
    try {
      const items = await localCall('get', RATES_KEY);
      const entry = items && items[RATES_KEY];
      if (!entry || typeof entry !== 'object' || !isValidRates(entry.rates)) return null;
      const fetchedAt = typeof entry.fetchedAt === 'number' && Number.isFinite(entry.fetchedAt) ? entry.fetchedAt : 0;
      return { rates: entry.rates, fetchedAt };
    } catch {
      return null;
    }
  }

  function extractRates(data) {
    if (!data || typeof data !== 'object') return null;
    if (data.result !== undefined && data.result !== 'success') return null;
    if (data.base_code !== undefined && data.base_code !== 'USD') return null;
    if (!isValidRates(data.rates)) return null;
    return { ...data.rates };
  }

  async function loadRates() {
    const cached = await readCache();
    return cached ? cached.rates : FALLBACK_RATES;
  }

  async function refreshRates() {
    const cached = await readCache();
    const now = Date.now();
    if (cached && cached.fetchedAt > 0 && now - cached.fetchedAt >= 0 && now - cached.fetchedAt <= MAX_AGE_MS) {
      return cached.rates;
    }
    const previous = cached ? cached.rates : FALLBACK_RATES;
    try {
      const fetcher = globalThis.fetch;
      if (typeof fetcher !== 'function') throw new Error('fetch is unavailable');
      const response = await fetcher(RATES_URL);
      if (!response || response.ok === false || (typeof response.status === 'number' && response.status >= 400)) {
        throw new Error('Rates request failed');
      }
      const data = await response.json();
      const rates = extractRates(data);
      if (!rates) throw new Error('Invalid rates response');
      await localCall('set', { [RATES_KEY]: { rates, fetchedAt: now } });
      return rates;
    } catch {
      return previous;
    }
  }

  globalThis.Affordable.convert = convert;
  globalThis.Affordable.FALLBACK_RATES = FALLBACK_RATES;
  globalThis.Affordable.loadRates = loadRates;
  globalThis.Affordable.refreshRates = refreshRates;
})();
