/* Affordable: popup. Classic script after the core scripts and shared.js. */
'use strict';

(() => {
  const A = globalThis.Affordable;
  const UI = globalThis.AffordableUI;
  const $ = (id) => document.getElementById(id);

  let settings = A.normaliseSettings({});
  let site = { kind: 'none', hostname: '', site: null };

  const save = UI.saver($('saveStatus'), { onError: () => render() });
  const currency = () => settings.currency || UI.suggestedCurrency();
  const drawMonth = UI.month($('month'));

  const salary = UI.amountField($('salary'), {
    currency,
    onValue(value) {
      const patch = { salary: value };
      if (!settings.currency) patch.currency = currency();
      save(patch, 400).then((next) => { if (next) { settings = next; renderSite(); } });
      renderCalc(value);
    },
  });
  const price = UI.amountField($('price'), { currency, onValue: () => renderCalc() });

  function renderSite() {
    const host = $('siteHost');
    const state = $('siteState');
    const siteSwitch = $('siteSwitch');
    const offEverywhere = settings.disabled;
    document.body.dataset.site = site.kind;
    document.body.classList.toggle('is-off', offEverywhere);
    document.body.classList.toggle('is-off-here', site.kind === 'supported' && (!settings.salary || settings.disabledSites.includes(site.hostname)));
    state.textContent = '';
    siteSwitch.hidden = site.kind !== 'supported';

    if (site.kind === 'none') {
      host.textContent = 'This page';
      state.textContent = 'Work time shows on shop websites.';
    } else if (site.kind === 'unsupported') {
      host.textContent = UI.shortHost(site.hostname);
      const link = document.createElement('a');
      link.href = UI.REQUEST_SHOP_URL;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = 'Ask for it';
      state.append('Not a supported shop yet. ', link);
    } else {
      const offHere = settings.disabledSites.includes(site.hostname);
      host.textContent = UI.shortHost(site.hostname);
      siteSwitch.checked = !offHere && !offEverywhere;
      siteSwitch.disabled = offEverywhere;
      $('siteSwitchLabel').textContent = `Show work time on ${UI.shortHost(site.hostname)}`;
      state.textContent = offEverywhere ? 'Off on all shops'
        : offHere ? 'Switched off here'
        : !settings.salary ? 'Add your pay below to see work time here'
        : 'Showing work time';
    }

    $('allSwitch').checked = !offEverywhere;
    $('allState').textContent = offEverywhere ? 'Off on all shops' : 'On';
  }

  function renderCalc(salaryValue = settings.salary) {
    const s = { ...settings, salary: salaryValue };
    const amount = price.value();
    const time = $('resultTime');
    const note = $('resultNote');
    const result = $('result');

    let days = 0;
    let over = false;
    if (!s.salary) {
      result.dataset.state = 'empty';
      time.textContent = `Your month: ${s.workDays} work days`;
      note.textContent = 'Add your take-home pay to see what a price takes.';
    } else if (!amount) {
      result.dataset.state = 'empty';
      const perDay = s.salary / s.workDays;
      time.textContent = `${UI.formatMoney(Math.round(perDay), currency())} a day`;
      note.textContent = 'Type a price to fill in the days it takes to earn.';
    } else {
      const { result: r, days: d } = UI.daysOf(amount, s);
      days = d;
      over = s.budget != null && amount > s.budget;
      result.dataset.state = over ? 'over' : 'result';
      time.textContent = r.label;
      note.textContent = over
        ? `${r.percent} of a month’s pay, over your ${UI.formatMoney(s.budget, currency())} budget`
        : `${r.percent} of a month’s pay`;
    }
    drawMonth({ days, workDays: s.workDays, workHours: s.workHours, over });
  }

  function render() {
    const symbol = UI.currencySymbol(currency());
    $('salarySymbol').textContent = symbol;
    $('priceSymbol').textContent = symbol;
    $('salary').placeholder = UI.payPlaceholder(currency());
    salary.set(settings.salary);
    renderSite();
    renderCalc();
    $('showTime').checked = !settings.percentageMode;
    $('showShare').checked = settings.percentageMode;
    $('hoverSwitch').checked = settings.hoverMode;
    $('colourSwitch').checked = settings.colourCodePrices;
  }

  async function apply(patch) {
    const next = await save(patch);
    if (next) settings = next;
    render();
  }

  $('siteSwitch').addEventListener('change', (event) => {
    const others = settings.disabledSites.filter((host) => host !== site.hostname);
    apply({ disabledSites: event.target.checked ? others : [...others, site.hostname] });
  });
  $('allSwitch').addEventListener('change', (event) => apply({ disabled: !event.target.checked }));
  for (const radio of document.querySelectorAll('input[name="showAs"]')) {
    radio.addEventListener('change', () => apply({ percentageMode: $('showShare').checked }));
  }
  $('hoverSwitch').addEventListener('change', (event) => apply({ hoverMode: event.target.checked }));
  $('colourSwitch').addEventListener('change', (event) => apply({ colourCodePrices: event.target.checked }));
  $('allSettings').addEventListener('click', UI.openSettings);

  (async () => {
    try {
      [settings, site] = await Promise.all([A.loadSettings(), UI.currentSite()]);
    } catch (error) {
      site = await UI.currentSite();
    }
    render();
    (settings.salary ? $('price') : $('salary')).focus();
    A.onSettingsChange((next) => { settings = next; render(); });
  })();
})();
