/* Affordable: helpers shared by popup.html and settings.html.
   Classic script. Needs the core scripts (globalThis.Affordable) first and
   exposes globalThis.AffordableUI. Makes no network requests. */
'use strict';

globalThis.AffordableUI = (() => {
  const A = globalThis.Affordable;
  const REQUEST_SHOP_URL = 'https://github.com/me-heer/affordable/issues/new';

  /* ---------- locale and currency ---------- */

  const REGION_CURRENCY = {
    IN: 'INR', US: 'USD', GB: 'GBP', IE: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR',
    NL: 'EUR', BE: 'EUR', AT: 'EUR', PT: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR',
    LT: 'EUR', LV: 'EUR', EE: 'EUR', LU: 'EUR', MT: 'EUR', CY: 'EUR', HR: 'EUR',
    JP: 'JPY', CN: 'CNY', HK: 'HKD', TW: 'TWD', KR: 'KRW', SG: 'SGD', MY: 'MYR', ID: 'IDR',
    TH: 'THB', VN: 'VND', PH: 'PHP', AU: 'AUD', NZ: 'NZD', CA: 'CAD', MX: 'MXN', BR: 'BRL',
    AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK',
    IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN', TR: 'TRY', UA: 'UAH',
    IL: 'ILS', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', EG: 'EGP',
    MA: 'MAD', NG: 'NGN', KE: 'KES', GH: 'GHS', ZA: 'ZAR', PK: 'PKR', BD: 'BDT', LK: 'LKR',
    NP: 'NPR',
  };

  function languages() {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    return list.filter(Boolean);
  }

  function browserRegion() {
    for (const tag of languages()) {
      try {
        const region = new Intl.Locale(tag).maximize().region;
        if (region) return region;
      } catch (error) { /* ignore malformed tags */ }
    }
    return '';
  }

  function suggestedCurrency() {
    return REGION_CURRENCY[browserRegion()] || 'USD';
  }

  /* Indian grouping for rupees (1,00,000); the browser's own grouping otherwise. */
  function localeFor(currency) {
    return currency === 'INR' ? 'en-IN' : languages()[0];
  }

  function separators(locale) {
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
    return {
      group: (parts.find((p) => p.type === 'group') || {}).value || ',',
      decimal: (parts.find((p) => p.type === 'decimal') || {}).value || '.',
    };
  }

  function currencyName(code) {
    try {
      return new Intl.DisplayNames(languages(), { type: 'currency' }).of(code) || code;
    } catch (error) {
      return code;
    }
  }

  /* A believable month of take-home pay for the pay field's placeholder. Other
     currencies get no amount, rather than a converted figure nobody earns. */
  const PAY_EXAMPLES = { INR: 80000, USD: 4500, CAD: 4500, AUD: 6000, EUR: 2800, GBP: 2600, AED: 15000, ZAR: 25000 };

  function payPlaceholder(code) {
    const pay = PAY_EXAMPLES[code];
    return pay ? `${formatNumber(pay, code, 0)}…` : 'Amount…';
  }

  function currencySymbol(code) {
    if (!code) return '';
    try {
      const part = new Intl.NumberFormat(localeFor(code), { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0).find((p) => p.type === 'currency');
      return part ? part.value : code;
    } catch (error) {
      return code;
    }
  }

  /* Every currency the browser can name and the rates table can convert. */
  function currencyCodes() {
    const rated = Object.keys(A.FALLBACK_RATES || {});
    let known = rated;
    try {
      const supported = new Set(Intl.supportedValuesOf('currency'));
      known = rated.filter((code) => supported.has(code));
    } catch (error) { /* older browsers: use the rates table */ }
    return known.sort((a, b) => currencyName(a).localeCompare(currencyName(b)));
  }

  function formatNumber(value, currency, fractionDigits) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    const digits = fractionDigits ?? (Number.isInteger(n) ? 0 : 2);
    return new Intl.NumberFormat(localeFor(currency), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  }

  function formatMoney(value, currency) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    if (!currency) return formatNumber(n, currency);
    try {
      return new Intl.NumberFormat(localeFor(currency), {
        style: 'currency', currency, currencyDisplay: 'narrowSymbol',
        minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(n) || n >= 1000 ? 0 : 2,
      }).format(n);
    } catch (error) {
      return formatNumber(n, currency);
    }
  }

  /* ---------- amount fields: grouped as you type ---------- */

  function parseAmount(text, currency) {
    const { decimal } = separators(localeFor(currency));
    let out = '';
    let seenDecimal = false;
    for (const ch of String(text ?? '')) {
      if (ch >= '0' && ch <= '9') out += ch;
      else if (ch === decimal && !seenDecimal) { out += '.'; seenDecimal = true; }
    }
    if (!out || out === '.') return null;
    const n = Number(out);
    return Number.isFinite(n) ? n : null;
  }

  /* Regroups the field on every keystroke and keeps the caret after the same digit. */
  function amountField(input, { currency, onValue, decimals = 2 }) {
    const reformat = () => {
      const code = currency();
      const { decimal } = separators(localeFor(code));
      const raw = input.value;
      const caret = input.selectionStart ?? raw.length;
      const isKept = (ch) => (ch >= '0' && ch <= '9') || ch === decimal;
      let before = 0;
      for (let i = 0; i < caret; i++) if (isKept(raw[i])) before++;

      let whole = '';
      let fraction = null;
      for (const ch of raw) {
        if (ch >= '0' && ch <= '9') {
          if (fraction === null) whole += ch;
          else if (fraction.length < decimals) fraction += ch;
        } else if (ch === decimal && fraction === null && decimals > 0) {
          fraction = '';
        }
      }
      whole = whole.replace(/^0+(?=\d)/, '');
      let text = whole ? new Intl.NumberFormat(localeFor(code), { maximumFractionDigits: 0 }).format(Number(whole)) : '';
      if (fraction !== null) text += (text ? '' : '0') + decimal + fraction;

      if (text !== raw) {
        input.value = text;
        let pos = 0;
        let seen = 0;
        while (pos < text.length && seen < before) {
          if (isKept(text[pos])) seen++;
          pos++;
        }
        if (document.activeElement === input) input.setSelectionRange(pos, pos);
      }
      onValue(text ? parseAmount(text, code) : null);
    };
    input.addEventListener('input', reformat);
    return {
      set(value) {
        if (document.activeElement === input) return;
        input.value = value == null ? '' : formatNumber(value, currency());
      },
      value() {
        return parseAmount(input.value, currency());
      },
      regroup() {
        const value = parseAmount(input.value, currency());
        input.value = value == null ? '' : formatNumber(value, currency());
      },
    };
  }

  /* ---------- saving ---------- */

  /* Quiet confirmation in a status element; a plain reason when Chrome refuses. */
  function saver(statusEl, { onError } = {}) {
    let timer = null;
    let hide = null;
    let pending = {};
    let waiters = [];

    const show = (text, kind) => {
      clearTimeout(hide);
      statusEl.textContent = text;
      statusEl.dataset.kind = kind;
      if (kind === 'saved') hide = setTimeout(() => { statusEl.textContent = ''; statusEl.dataset.kind = ''; }, 2000);
    };

    const flush = async () => {
      const patch = pending;
      const done = waiters;
      pending = {};
      waiters = [];
      try {
        const next = await A.saveSettings(patch);
        show('Saved', 'saved');
        done.forEach((resolve) => resolve(next));
      } catch (error) {
        const message = error && error.message ? error.message.replace(/\.$/, '') : '';
        const reason = /QUOTA_BYTES/i.test(message) ? 'Chrome’s sync storage is full'
          : /MAX_WRITE_OPERATIONS/i.test(message) ? 'Chrome allows only so many changes a minute; wait a moment'
          : message || 'Chrome did not say why';
        show(`Not saved: ${reason}. Try again.`, 'error');
        done.forEach((resolve) => resolve(null));
        if (onError) onError(error);
      }
    };

    /* A change typed just before the page closes still gets saved. */
    addEventListener('pagehide', () => { if (waiters.length) { clearTimeout(timer); flush(); } });

    /* Resolves with the saved settings, or null when saving failed. */
    function save(patch, delay = 0) {
      Object.assign(pending, patch);
      clearTimeout(timer);
      return new Promise((resolve) => {
        waiters.push(resolve);
        timer = setTimeout(flush, delay);
      });
    }
    /* Drops a value still waiting to be saved, such as the 4 typed on the way to an invalid 40. */
    save.cancel = (key) => {
      delete pending[key];
      if (Object.keys(pending).length) return;
      clearTimeout(timer);
      waiters.splice(0).forEach((resolve) => resolve(null));
    };
    return save;
  }

  /* ---------- the working month ---------- */

  function weekLength(workDays) {
    return Math.min(7, Math.max(1, Math.round(workDays / 4.345)));
  }

  /* Draws the month as its work days, grouped into weeks, each day split into
     hour slots. `days` is how many work days a price takes. */
  function month(container) {
    let shape = '';
    let fills = [];
    const grid = document.createElement('div');
    grid.className = 'month-grid';
    const extra = document.createElement('p');
    extra.className = 'month-extra';
    const tokens = document.createElement('span');
    tokens.className = 'month-tokens';
    const extraText = document.createElement('span');
    extra.append(tokens, extraText);
    container.classList.add('month');
    container.setAttribute('aria-hidden', 'true');
    container.append(extra, grid);

    function build(workDays, workHours) {
      const key = `${workDays}x${workHours}`;
      if (key === shape) return;
      shape = key;
      grid.textContent = '';
      fills = [];
      const perWeek = weekLength(workDays);
      container.style.setProperty('--hours', Math.min(12, Math.ceil(workHours)));
      let week = null;
      for (let d = 0; d < workDays; d++) {
        if (d % perWeek === 0) {
          week = document.createElement('span');
          week.className = 'month-week';
          grid.append(week);
        }
        const day = document.createElement('span');
        day.className = 'month-day';
        const fill = document.createElement('i');
        day.append(fill);
        week.append(day);
        week.style.setProperty('--span', week.childElementCount);
        fills.push(fill);
      }
    }

    return function render({ days = 0, workDays = 22, workHours = 8, over = false } = {}) {
      workDays = Math.round(Math.min(31, Math.max(1, workDays)));
      workHours = Math.min(24, Math.max(1, workHours));
      build(workDays, workHours);
      container.classList.toggle('is-over', over);

      const total = Math.max(0, days || 0);
      let months = Math.floor(total / workDays + 1e-9);
      let rest = total - months * workDays;
      if (months > 0 && rest < 1e-6) { months -= 1; rest = workDays; }

      extra.hidden = months === 0;
      tokens.textContent = '';
      for (let i = 0; i < Math.min(months, 12); i++) tokens.append(document.createElement('span'));
      extraText.textContent = months === 0 ? '' : `${months === 1 ? 'A full month' : `${months} full months`}, then`;

      fills.forEach((fill, i) => fill.style.setProperty('--fill', Math.max(0, Math.min(1, rest - i)).toFixed(3)));
    };
  }

  function daysOf(amount, settings) {
    const result = A.earnTime(amount, settings);
    return { result, days: result.minutes / 60 / settings.workHours };
  }

  /* ---------- this tab ---------- */

  async function currentSite() {
    let tab = null;
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      tab = tabs && tabs[0];
    } catch (error) { /* no tabs API */ }
    let url = null;
    try { url = tab && tab.url ? new URL(tab.url) : null; } catch (error) { url = null; }
    if (!url || !/^https?:$/.test(url.protocol)) return { kind: 'none', hostname: '', site: null };
    const site = typeof A.siteFor === 'function' ? A.siteFor(url.hostname) : null;
    return { kind: site ? 'supported' : 'unsupported', hostname: url.hostname, site };
  }

  function shortHost(hostname) {
    return String(hostname || '').replace(/^www\./, '');
  }

  function openSettings(event) {
    if (globalThis.chrome && chrome.runtime && chrome.runtime.openOptionsPage) {
      if (event) event.preventDefault();
      chrome.runtime.openOptionsPage();
      window.close();
    }
  }

  return {
    REQUEST_SHOP_URL,
    suggestedCurrency, localeFor, currencyName, currencySymbol, currencyCodes, payPlaceholder,
    formatNumber, formatMoney, parseAmount, amountField,
    saver, month, daysOf, currentSite, shortHost, openSettings,
  };
})();
