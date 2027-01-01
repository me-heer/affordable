globalThis.Affordable ??= {};
(function () {
  'use strict';

  // Every currency in the rates snapshot, so any of them can be a site default.
  const CURRENCY_CODES = new Set((
    'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL ' +
    'BSD BTN BWP BYN BZD CAD CDF CHF CLF CLP CNH CNY COP CRC CUP CVE CZK DJF DKK DOP ' +
    'DZD EGP ERN ETB EUR FJD FKP FOK GBP GEL GGP GHS GIP GMD GNF GTQ GYD HKD HNL HRK ' +
    'HTG HUF IDR ILS IMP INR IQD IRR ISK JEP JMD JOD JPY KES KGS KHR KID KMF KRW KWD ' +
    'KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN ' +
    'MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB ' +
    'RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SYP SZL THB TJS TMT TND ' +
    'TOP TRY TTD TVD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XDR XOF ' +
    'XPF YER ZAR ZMW ZWG ZWL'
  ).split(' '));

  const DOLLAR_CURRENCIES = new Set(['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN', 'TWD', 'ARS', 'CLP', 'COP', 'UYU']);
  const KRONER = new Set(['SEK', 'NOK', 'DKK', 'ISK']);

  const CODE_TOKENS = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CNY', 'AUD', 'CAD', 'NZD', 'HKD', 'SGD', 'MYR', 'IDR', 'THB', 'VND', 'PHP', 'KRW', 'BRL', 'MXN', 'ZAR', 'AED', 'CHF', 'PLN', 'SEK', 'NOK', 'DKK', 'ISK', 'TWD', 'TRY', 'SAR', 'EGP'];

  const resolveDollar = (def) => (DOLLAR_CURRENCIES.has(def) ? def : 'USD');
  const resolveYen = (def) => (def === 'CNY' ? 'CNY' : 'JPY');
  const resolveKroner = (def) => (KRONER.has(def) ? def : 'SEK');
  const resolveCode = (_, match) => match[1].toUpperCase();

  const PREFIX_CODES = new RegExp(`^(${CODE_TOKENS.join('|')})\\s*(?=\\d)`, 'i');
  const SUFFIX_CODES = new RegExp(`^(${CODE_TOKENS.join('|')})$`, 'i');

  const PREFIX_TOKENS = [
    [/^US\s*\$\s*/i, () => 'USD'],
    [/^(?:C|CA)\s*\$\s*/i, () => 'CAD'],
    [/^AU?\s*\$\s*/i, () => 'AUD'],
    [/^S\s*\$\s*/i, () => 'SGD'],
    [/^MX\s*\$\s*/i, () => 'MXN'],
    [/^R\s*\$\s*/i, () => 'BRL'],
    [/^HK\s*\$\s*/i, () => 'HKD'],
    [/^NZ\s*\$\s*/i, () => 'NZD'],
    [/^NT\s*\$\s*/i, () => 'TWD'],
    [/^CN¥\s*/i, () => 'CNY'],
    [/^\$\s*/, (def) => resolveDollar(def)],
    [/^₹\s*/, () => 'INR'],
    [/^₺\s*/, () => 'TRY'],
    [/^Rs\.?\s*(?=\d)/i, () => 'INR'],
    [/^Rp\.?\s*(?=\d)/i, () => 'IDR'],
    [/^RM\s*(?=\d)/i, () => 'MYR'],
    [/^€\s*/, () => 'EUR'],
    [/^£\s*/, () => 'GBP'],
    [/^¥\s*/, (def) => resolveYen(def)],
    [/^￥\s*/, (def) => resolveYen(def)],
    [/^円\s*/, () => 'JPY'],
    [/^฿\s*/, () => 'THB'],
    [/^₫\s*/, () => 'VND'],
    [/^₱\s*/, () => 'PHP'],
    [/^₩\s*/, () => 'KRW'],
    [/^zł\s*/i, () => 'PLN'],
    [/^kr\.?\s*/i, (def) => resolveKroner(def)],
    [PREFIX_CODES, resolveCode],
    [/^R\s*(?=\d)/i, () => 'ZAR'],
  ];

  const SUFFIX_TOKENS = [
    [/^\$$/, (def) => resolveDollar(def)],
    [/^₹$/, () => 'INR'],
    [/^₺$/, () => 'TRY'],
    [/^€$/, () => 'EUR'],
    [/^£$/, () => 'GBP'],
    [/^¥$/, (def) => resolveYen(def)],
    [/^￥$/, (def) => resolveYen(def)],
    [/^円$/, () => 'JPY'],
    [/^฿$/, () => 'THB'],
    [/^₫$/, () => 'VND'],
    [/^₱$/, () => 'PHP'],
    [/^₩$/, () => 'KRW'],
    [/^zł$/i, () => 'PLN'],
    [/^kr\.?$/i, (def) => resolveKroner(def)],
    [/^Rs\.?$/i, () => 'INR'],
    [/^Rp\.?$/i, () => 'IDR'],
    [/^RM$/i, () => 'MYR'],
    [/^R$/, () => 'ZAR'],
    [SUFFIX_CODES, resolveCode],
  ];

  const WRAP_PREFIX = /^(?:(?:starting\s+from|starting\s+at|(?:sale|current|deal)\s+price|from|now|price)\b[\s:]*)+/i;
  const WRAP_SUFFIX = /(?:[\s:.]*(?:onwards|now)\b\.?)+$/i;
  const RANGE_SEPARATOR = /\s+to\s+|\s*[–—−]\s*|\s+-\s*|(?<=\d)-(?=\D)/i;

  function parseGroupedInt(str, decimalSeparator) {
    if (/^\d+$/.test(str)) return str;
    const separators = str.match(/[.,' ]/g);
    if (!separators) return null;
    if (new Set(separators).size !== 1) return null;
    const separator = separators[0];
    if (separator === decimalSeparator) return null;
    if (separator === ',') {
      const western = /^\d{1,3}(?:,\d{3})+$/.test(str);
      const indian = /^\d{1,2}(?:,\d{2})*,\d{3}$/.test(str);
      if (!western && !indian) return null;
      return str.replace(/,/g, '');
    }
    const escaped = separator === '.' ? '\\.' : separator;
    if (!new RegExp(`^\\d{1,3}(?:${escaped}\\d{3})+$`).test(str)) return null;
    return str.split(separator).join('');
  }

  function parseNumber(token, decimalOption) {
    let decimal = null;
    const dots = (token.match(/\./g) || []).length;
    const commas = (token.match(/,/g) || []).length;

    if (dots && commas) {
      const candidate = token.lastIndexOf('.') > token.lastIndexOf(',') ? '.' : ',';
      if ((candidate === '.' ? dots : commas) !== 1) return null;
      decimal = candidate;
    } else if (dots === 1 || commas === 1) {
      const separator = dots === 1 ? '.' : ',';
      const [whole, fraction] = token.split(separator);
      // Three trailing digits are the ambiguous case ("1.299" is 1299 unless the site says '.' is decimal).
      const ambiguous = fraction.length === 3 && /^\d{1,3}$/.test(whole) && whole !== '0';
      decimal = ambiguous && decimalOption !== separator ? null : separator;
    }

    let whole = token;
    let fraction = '';
    if (decimal) {
      const index = token.lastIndexOf(decimal);
      whole = token.slice(0, index);
      fraction = token.slice(index + 1);
      if (!/^\d+$/.test(fraction)) return null;
    }
    const digits = parseGroupedInt(whole, decimal);
    if (digits === null) return null;
    const value = Number(fraction ? `${digits}.${fraction}` : digits);
    if (!Number.isFinite(value) || value <= 0) return null;
    return value;
  }

  function parseSide(input, decimalOption, defaultCurrency) {
    let rest = input.trim();
    if (!rest) return null;
    let currency = null;

    for (const [re, resolve] of PREFIX_TOKENS) {
      const match = re.exec(rest);
      if (!match) continue;
      currency = resolve(defaultCurrency, match);
      rest = rest.slice(match[0].length).trimStart();
      break;
    }

    if (!/^\d/.test(rest)) return null;
    const numberMatch = /^\d+(?:[.,' ]\d+)*/.exec(rest);
    if (!numberMatch) return null;
    const amount = parseNumber(numberMatch[0], decimalOption);
    if (amount === null) return null;

    const tail = rest.slice(numberMatch[0].length).trim();
    if (tail) {
      if (currency !== null) return null;
      let found = false;
      for (const [re, resolve] of SUFFIX_TOKENS) {
        const match = re.exec(tail);
        if (!match) continue;
        currency = resolve(defaultCurrency, match);
        found = true;
        break;
      }
      if (!found) return null;
    }
    return { amount, currency };
  }

  function parsePrice(text, options) {
    if (typeof text !== 'string') return null;
    const opts = options && typeof options === 'object' ? options : {};
    const defaultCurrency = typeof opts.currency === 'string' && CURRENCY_CODES.has(opts.currency.trim().toUpperCase())
      ? opts.currency.trim().toUpperCase()
      : '';
    const decimalOption = opts.decimal === '.' || opts.decimal === ',' ? opts.decimal : null;
    const bare = opts.bare === true;

    let s = text.replace(/\s+/g, ' ').trim();
    // An explicit ISO code takes precedence over a regional dollar default.
    s = s.replace(/\b(USD|CAD|AUD|NZD|SGD|HKD|MXN|TWD)\s*\$/gi, '$1 ');
    if (!s) return null;
    s = s.replace(WRAP_PREFIX, '').replace(WRAP_SUFFIX, '').trim();
    if (!s) return null;

    const parts = s.split(RANGE_SEPARATOR);
    if (parts.length === 1) {
      const parsed = parseSide(parts[0], decimalOption, defaultCurrency);
      if (!parsed) return null;
      let currency = parsed.currency;
      if (currency === null) {
        if (!bare || !defaultCurrency) return null;
        currency = defaultCurrency;
      }
      return { amount: parsed.amount, currency };
    }
    if (parts.length === 2) {
      const left = parseSide(parts[0], decimalOption, defaultCurrency);
      const right = parseSide(parts[1], decimalOption, defaultCurrency);
      if (!left || !right) return null;
      if (left.currency && right.currency && left.currency !== right.currency) return null;
      let currency = left.currency || right.currency;
      if (currency === null) {
        if (!bare || !defaultCurrency) return null;
        currency = defaultCurrency;
      }
      return { amount: left.amount, upper: right.amount, currency };
    }
    return null;
  }

  function roundUpPrice(amount) {
    const value = typeof amount === 'number' ? amount : Number(amount);
    if (!Number.isFinite(value) || value <= 0) return value;
    const length = String(Math.trunc(value)).length;
    let step = 10;
    for (let i = 0; i < length; i++) {
      const target = Math.ceil(value / step) * step;
      const difference = target - value;
      if (difference > 0 && (difference * 100) / value < 1) return target;
      step *= 10;
    }
    return value;
  }

  globalThis.Affordable.parsePrice = parsePrice;
  globalThis.Affordable.roundUpPrice = roundUpPrice;
})();
