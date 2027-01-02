/* Affordable: settings page and first run (settings.html?welcome).
   Classic script after the core scripts and shared.js. */
'use strict';

(() => {
  const A = globalThis.Affordable;
  const UI = globalThis.AffordableUI;
  const $ = (id) => document.getElementById(id);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const isWelcome = new URLSearchParams(location.search).has('welcome');

  let settings = A.normaliseSettings({});

  /* Controls change `settings` at once; a failed save reloads what is stored. */
  const save = UI.saver($('saveStatus'), {
    onError: async () => {
      try { settings = await A.loadSettings(); } catch (error) { /* keep what is shown */ }
      render();
    },
  });
  const currency = () => settings.currency || UI.suggestedCurrency();

  function change(patch, delay = 0) {
    Object.assign(settings, patch);
    render();
    return save(patch, delay);
  }

  /* ---------- example prices in the chosen currency ---------- */

  const RUPEE_EXAMPLES = { small: 299, plain: 4999, large: 24999, strict: 999, phone: 24999 };

  /* A mid-range phone where a straight conversion from rupees would look odd. */
  const PHONE = { USD: 499, EUR: 499, GBP: 449, CAD: 649, AUD: 799, NZD: 849, SGD: 699, HKD: 3999, JPY: 69800, KRW: 699000, AED: 1899, SAR: 1899, ZAR: 8999, CHF: 499 };

  function example(kind) {
    const rupees = RUPEE_EXAMPLES[kind];
    const code = currency();
    if (code === 'INR') return rupees;
    if (kind === 'phone' && PHONE[code]) return PHONE[code];
    const value = A.convert(rupees, 'INR', code, A.FALLBACK_RATES);
    if (!value) return rupees;
    const step = 10 ** (Math.floor(Math.log10(value)) - 1);
    const round = Math.ceil(value / step) * step;
    return round >= 100 ? round - 1 : Math.round((round - 0.01) * 100) / 100;
  }

  /* The examples answer card.js the way the engine does on shops. */
  const exampleInfo = new WeakMap();
  const enginePriceInfo = A.priceInfo;
  A.priceInfo = (el) => exampleInfo.get(el) || (enginePriceInfo ? enginePriceInfo(el) : null);

  /* Sets the same attributes the engine sets on a shop's price. */
  function drawExample(el, amount, { over = false } = {}) {
    const shown = settings.strictPriceMode ? A.roundUpPrice(amount) : amount;
    let price = el.firstElementChild;
    if (!price) {
      price = document.createElement('span');
      price.className = 'example-price';
      el.append(price);
    }
    price.textContent = UI.formatMoney(shown, currency());
    const s = { ...settings, salary: settings.salary || 80000 };
    const result = A.earnTime(shown, s);
    price.setAttribute('data-affordable', settings.percentageMode ? result.percent : result.label);
    if (settings.colourCodePrices) price.setAttribute('data-affordable-tier', String(result.tier));
    else price.removeAttribute('data-affordable-tier');
    price.toggleAttribute('data-affordable-over', over);
    exampleInfo.set(price, {
      amount: shown, upper: null, currency: currency(), time: result, settings: { ...s, currency: currency() },
      original: shown !== amount ? UI.formatMoney(amount, currency()) : null,
      over: over && settings.budget != null ? shown - settings.budget : null,
    });
  }

  /* ---------- currency picker ---------- */

  function fillCurrencies() {
    const suggested = UI.suggestedCurrency();
    const codes = UI.currencyCodes();
    for (const select of all('select[data-setting="currency"]')) {
      select.textContent = '';
      const top = document.createElement('optgroup');
      top.label = 'Suggested for your region';
      const rest = document.createElement('optgroup');
      rest.label = 'All currencies';
      for (const code of codes) {
        const option = new Option(`${UI.currencyName(code)} (${code})`, code);
        (code === suggested ? top : rest).append(option);
      }
      select.append(top, rest);
    }
  }

  /* ---------- fields bound to settings ---------- */

  const amountFields = all('input[data-setting="salary"], input[data-setting="budget"]').map((input) => {
    const key = input.dataset.setting;
    const field = UI.amountField(input, {
      currency,
      onValue(value) {
        const patch = { [key]: value };
        if (key === 'salary' && !settings.currency) patch.currency = currency();
        if (key === 'salary' && isWelcome) $('welcomeSalaryError').hidden = true;
        change(patch, 400);
      },
    });
    return { key, field };
  });

  const tryPrice = UI.amountField($('tryPrice'), { currency, onValue: () => renderWorktime() });

  const LIMITS = {
    workDays: { min: 1, max: 31, whole: true, message: 'Work days must be a whole number from 1 to 31.' },
    workHours: { min: 1, max: 24, whole: false, message: 'Hours a day must be from 1 to 24.' },
  };

  for (const input of all('input[type="number"][data-setting]')) {
    const key = input.dataset.setting;
    const limit = LIMITS[key];
    input.addEventListener('input', () => {
      const n = Number(input.value);
      const ok = input.value !== '' && Number.isFinite(n) && n >= limit.min && n <= limit.max && (!limit.whole || Number.isInteger(n));
      input.classList.toggle('is-invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      const error = $('hoursError');
      if (!isWelcome) {
        error.hidden = ok;
        error.textContent = ok ? '' : limit.message;
      }
      if (ok) change({ [key]: n }, 400);
      else {
        save.cancel(key);
        A.loadSettings().then((stored) => { settings[key] = stored[key]; }, () => {});
      }
    });
    input.addEventListener('blur', () => {
      if (input.classList.contains('is-invalid')) return;
      input.value = String(settings[key]);
    });
  }

  for (const select of all('select[data-setting="currency"]')) {
    select.addEventListener('change', () => {
      change({ currency: select.value });
      for (const { field } of amountFields) field.regroup();
      tryPrice.regroup();
      render();
    });
  }

  for (const input of all('input.switch[data-setting]')) {
    input.addEventListener('change', () => change({ [input.dataset.setting]: input.checked }));
  }
  $('allSwitch').addEventListener('change', (event) => change({ disabled: !event.target.checked }));
  for (const radio of all('input[name="showAs"]')) {
    radio.addEventListener('change', () => change({ percentageMode: $('showShare').checked }));
  }
  $('budgetClear').addEventListener('click', () => {
    $('budget').value = '';
    change({ budget: null });
    $('budget').focus();
  });

  /* ---------- rendering ---------- */

  function renderFields() {
    for (const el of all('[data-symbol]')) el.textContent = UI.currencySymbol(currency());
    for (const input of all('input[data-setting="salary"]')) input.placeholder = UI.payPlaceholder(currency());
    $('tryPrice').placeholder = `${UI.formatNumber(example('phone'), currency())}…`;
    for (const { key, field } of amountFields) field.set(settings[key]);
    for (const input of all('input[type="number"][data-setting]')) {
      if (document.activeElement !== input && !input.classList.contains('is-invalid')) input.value = String(settings[input.dataset.setting]);
    }
    for (const select of all('select[data-setting="currency"]')) select.value = currency();
    for (const input of all('input.switch[data-setting]')) input.checked = settings[input.dataset.setting];
    $('allSwitch').checked = !settings.disabled;
    $('showTime').checked = !settings.percentageMode;
    $('showShare').checked = settings.percentageMode;
  }

  function renderWorktime() {
    const draw = renderWorktime.draw || (renderWorktime.draw = UI.month($('worktimeMonth')));
    const rate = $('worktimeRate');
    const amount = tryPrice.value();
    if (!settings.salary) {
      draw({ workDays: settings.workDays, workHours: settings.workHours });
      rate.textContent = `${settings.workDays} work days of ${settings.workHours} hours. Add your pay to see what each one earns.`;
      return;
    }
    if (!amount) {
      draw({ workDays: settings.workDays, workHours: settings.workHours });
      const day = settings.salary / settings.workDays;
      rate.textContent = `A day of work earns ${UI.formatMoney(Math.round(day), currency())}, an hour ${UI.formatMoney(Math.round(day / settings.workHours), currency())}.`;
      return;
    }
    const { result, days } = UI.daysOf(amount, settings);
    const over = settings.budget != null && amount > settings.budget;
    draw({ days, workDays: settings.workDays, workHours: settings.workHours, over });
    rate.textContent = `${UI.formatMoney(amount, currency())} takes ${result.phrase}, ${result.percent} of a month’s pay${over ? '. That is over your budget.' : '.'}`;
    rate.classList.toggle('is-over', over);
  }

  function renderLook() {
    for (const el of all('[data-example]')) {
      const kind = el.dataset.example;
      if (kind === 'over') continue;
      drawExample(el, example(kind === 'hover' ? 'plain' : kind));
    }
    $('hoverExample').toggleAttribute('data-affordable-hover', settings.hoverMode);
    const original = example('strict');
    $('strictHint').textContent = `${UI.formatMoney(original, currency())} shows as ${UI.formatMoney(A.roundUpPrice(original), currency())}, so a price just under a round number reads as what it is. Point at a rounded price to see the original.`;
  }

  function renderBudget() {
    const budget = settings.budget;
    $('budgetClear').hidden = budget == null;
    const exampleBox = $('budgetExample');
    if (budget == null) {
      $('budgetTime').textContent = 'No budget set. Every price shows.';
      exampleBox.hidden = true;
      return;
    }
    exampleBox.hidden = false;
    const s = { ...settings, salary: settings.salary || 80000 };
    $('budgetTime').textContent = settings.salary
      ? `${UI.formatMoney(budget, currency())} is ${A.earnTime(budget, s).phrase}. Point at the example to see its price.`
      : 'Point at the example to see its price.';
    const over = Math.round(budget * 1.6);
    drawExample(exampleBox.firstElementChild, over, { over: true });
  }

  function renderShops() {
    const list = $('regionList');
    const sites = Array.isArray(A.SITES) ? A.SITES : [];
    // Regions arrive as the shop list names them ("India", "US", "UK"); show full names.
    const regionName = (region) => {
      if (!/^[A-Z]{2}$/.test(region)) return region;
      try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(region === 'UK' ? 'GB' : region) || region; } catch (error) { return region; }
    };
    const regions = new Map();
    for (const site of sites) {
      const region = regionName(site.region || 'Worldwide');
      if (!regions.has(region)) regions.set(region, []);
      regions.get(region).push(site.name);
    }
    let home = '';
    try {
      const code = new Intl.Locale((navigator.languages && navigator.languages[0]) || navigator.language).maximize().region;
      home = regionName(code);
    } catch (error) { /* no region */ }
    // Your own region first, shops that sell everywhere last, the rest by name.
    const rank = (region) => (region === home ? 0 : region === 'Worldwide' ? 2 : 1);
    const order = [...regions.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    list.textContent = '';
    for (const region of order) {
      const group = document.createElement('div');
      group.className = 'region';
      const title = document.createElement('h4');
      title.textContent = region;
      const names = document.createElement('ul');
      for (const name of [...new Set(regions.get(region))].sort((a, b) => a.localeCompare(b))) {
        const li = document.createElement('li');
        li.textContent = name;
        names.append(li);
      }
      group.append(title, names);
      list.append(group);
    }
    if (!sites.length) list.textContent = 'The list of shops did not load.';

    const off = $('offList');
    off.textContent = '';
    $('offEmpty').hidden = settings.disabledSites.length > 0;
    for (const host of settings.disabledSites) {
      const site = typeof A.siteFor === 'function' ? A.siteFor(host) : null;
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.className = 'off-name';
      const name = document.createElement('strong');
      name.textContent = site ? site.name : UI.shortHost(host);
      const where = document.createElement('span');
      where.className = 'off-host';
      where.textContent = UI.shortHost(host);
      text.append(name, ' ', where);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-small';
      button.textContent = 'Turn back on';
      button.setAttribute('aria-label', `Turn ${name.textContent} back on`);
      button.addEventListener('click', () => {
        change({ disabledSites: settings.disabledSites.filter((h) => h !== host) });
        $('allSwitch').focus();
      });
      li.append(text, button);
      off.append(li);
    }
  }

  function renderWelcome() {
    const draw = renderWelcome.draw || (renderWelcome.draw = UI.month($('welcomeMonth')));
    const phone = example('phone');
    const money = UI.formatMoney(phone, currency());
    const caption = $('welcomeResult');
    caption.textContent = '';
    if (!settings.salary) {
      draw({ workDays: settings.workDays, workHours: settings.workHours });
      caption.append(`Your month has ${settings.workDays} work days. Enter your pay to see how many a ${money} phone takes.`);
      caption.dataset.state = 'empty';
      return;
    }
    const { result, days } = UI.daysOf(phone, settings);
    draw({ days, workDays: settings.workDays, workHours: settings.workHours });
    const strong = document.createElement('strong');
    strong.textContent = result.label;
    caption.append(`A ${money} phone takes `, strong, ' of work.');
    caption.dataset.state = 'result';
  }

  function render() {
    renderFields();
    if (isWelcome) {
      renderWelcome();
      return;
    }
    renderWorktime();
    renderLook();
    renderBudget();
    renderShops();
  }

  /* ---------- first run ---------- */

  function startWelcome() {
    document.body.classList.add('is-welcome');
    document.title = 'Welcome to Affordable';
    $('topPage').hidden = true;
    $('welcome').hidden = false;
    $('welcomeMore').addEventListener('click', (event) => {
      const more = $('welcomeHours');
      more.hidden = !more.hidden;
      event.target.setAttribute('aria-expanded', String(!more.hidden));
      event.target.textContent = more.hidden ? 'Change work days and hours' : 'Hide work days and hours';
      if (!more.hidden) more.querySelector('input').focus();
    });
    $('welcomeDone').addEventListener('click', async () => {
      if (!settings.salary) {
        $('welcomeSalaryError').hidden = false;
        $('welcomeSalary').setAttribute('aria-invalid', 'true');
        $('welcomeSalary').focus();
        return;
      }
      const saved = await save({ salary: settings.salary, currency: currency() });
      if (!saved) return;
      $('welcomeClosed').hidden = false;
      try {
        const tab = await chrome.tabs.getCurrent();
        if (tab) await chrome.tabs.remove(tab.id);
      } catch (error) {
        window.close();
      }
    });
    $('welcomeSalary').focus();
  }

  (async () => {
    try {
      settings = await A.loadSettings();
    } catch (error) {
      $('saveStatus').dataset.kind = 'error';
      $('saveStatus').textContent = `Settings did not load: ${error.message}.`;
    }
    fillCurrencies();
    if (isWelcome) startWelcome();
    else $('settings').hidden = false;
    render();
    A.onSettingsChange((next) => { settings = next; render(); });
  })();
})();
