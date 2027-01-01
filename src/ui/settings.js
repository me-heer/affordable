/* Affordable — settings page logic. Classic script; expects
   window.Affordable (engine) and window.AffordableUI (shared.js). */
"use strict";

(() => {
  const UI = window.AffordableUI;
  const $ = (id) => document.getElementById(id);

  const els = {
    saveStatus: $("saveStatus"),
    welcome: $("welcome"),
    welcomeSalary: $("welcomeSalary"),
    welcomeCurrency: $("welcomeCurrency"),
    welcomeCur: $("welcomeCur"),
    welcomeResult: $("welcomeResult"),
    welcomeStrip: $("welcomeStrip"),
    welcomePhrase: $("welcomePhrase"),
    welcomeDone: $("welcomeDone"),
    welcomeSkip: $("welcomeSkip"),
    main: $("main"),
    salary: $("salary"),
    salaryCur: $("salaryCur"),
    currency: $("currency"),
    workDays: $("workDays"),
    workHours: $("workHours"),
    payExample: $("payExample"),
    payStrip: $("payStrip"),
    payExampleText: $("payExampleText"),
    demoPrice: $("demoPrice"),
    segTime: $("segTime"),
    segPct: $("segPct"),
    hoverSwitch: $("hoverSwitch"),
    hoverDemo: $("hoverDemo"),
    colourSwitch: $("colourSwitch"),
    strictSwitch: $("strictSwitch"),
    strictDemo: $("strictDemo"),
    budget: $("budget"),
    budgetCur: $("budgetCur"),
    budgetClear: $("budgetClear"),
    budgetExampleRow: $("budgetExampleRow"),
    budgetDemo: $("budgetDemo"),
    siteList: $("siteList"),
    offSiteList: $("offSiteList"),
    offSitesEmpty: $("offSitesEmpty"),
    globalSwitch: $("globalSwitch")
  };

  /* A relatable big-ticket price per currency, for demos and welcome. */
  const SAMPLE_PRICE = {
    INR: 79900, USD: 999, EUR: 999, GBP: 899, JPY: 148000, KRW: 1350000,
    AUD: 1499, NZD: 1699, CAD: 1299, SGD: 1299, HKD: 7800, TWD: 31900,
    CHF: 899, SEK: 10490, NOK: 10490, DKK: 7490, PLN: 3999, CZK: 22990,
    HUF: 359990, ZAR: 18999, AED: 3699, SAR: 3749, BRL: 4999, MXN: 17999,
    THB: 35900, MYR: 4699, IDR: 15999000, PHP: 55990, VND: 24990000, TRY: 42999
  };

  const DEMO_PRICE = { INR: 4999, USD: 59, EUR: 55, GBP: 49, JPY: 8900, ZAR: 1099, AUD: 89, CAD: 79 };

  let settings = null;
  const status = UI.createSaveStatus(els.saveStatus);
  const save = UI.createSaver(status);
  const isWelcome = /[?&]welcome\b/.test(location.search);

  function displayCurrency() {
    return settings.currency || UI.suggestedCurrency() || "";
  }

  function samplePrice() {
    return SAMPLE_PRICE[displayCurrency()] || 999;
  }

  function demoPrice() {
    return DEMO_PRICE[displayCurrency()] || Math.max(5, Math.round(samplePrice() / 16));
  }

  /* ---------- currency selects ---------- */

  function fillCurrencySelect(select) {
    select.innerHTML = "";
    const auto = document.createElement("option");
    auto.value = "";
    auto.textContent = "Same as the shop";
    select.appendChild(auto);

    const suggested = UI.suggestedCurrency();
    const codes = UI.COMMON_CURRENCIES.slice();
    if (suggested && !codes.includes(suggested)) codes.unshift(suggested);

    for (const code of codes) {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = code === suggested
        ? `${UI.currencyName(code)} — suggested`
        : UI.currencyName(code);
      select.appendChild(opt);
    }
  }

  /* ---------- rendering ---------- */

  function renderSymbols() {
    const sym = UI.currencySymbol(displayCurrency());
    els.salaryCur.textContent = sym;
    els.budgetCur.textContent = sym;
    els.welcomeCur.textContent = sym;
  }

  function earnTime(amount) {
    return Affordable.earnTime(amount, settings);
  }

  function daysOf(result) {
    return result.minutes / (Math.max(1, settings.workHours || 8) * 60);
  }

  function renderPayExample() {
    if (!settings.salary) {
      els.payExample.hidden = true;
      return;
    }
    const price = samplePrice();
    const result = earnTime(price);
    UI.renderStrip(els.payStrip, daysOf(result), settings.workDays || 22, { maxRows: 3 });
    const money = UI.formatAmount(price, displayCurrency());
    els.payExampleText.innerHTML = "";
    const strong = document.createElement("span");
    strong.className = "num";
    strong.textContent = result.label;
    els.payExampleText.append(`A price of ${money} costs you `, strong, ` of work — ${result.percent} of your monthly pay.`);
    els.payExample.hidden = false;
  }

  function renderDemo() {
    const price = demoPrice();
    const money = UI.formatAmount(price, displayCurrency());
    els.demoPrice.textContent = money;
    els.hoverDemo.textContent = money;

    if (settings.salary) {
      const result = earnTime(price);
      els.demoPrice.setAttribute("data-affordable", settings.percentageMode ? result.percent : result.label);
      els.hoverDemo.setAttribute("data-affordable", result.label);
      if (settings.colourCodePrices) {
        els.demoPrice.setAttribute("data-affordable-tier", String(result.tier));
        els.hoverDemo.setAttribute("data-affordable-tier", String(result.tier));
      } else {
        els.demoPrice.removeAttribute("data-affordable-tier");
        els.hoverDemo.removeAttribute("data-affordable-tier");
      }
    } else {
      els.demoPrice.setAttribute("data-affordable", "6 days");
      els.hoverDemo.setAttribute("data-affordable", "6 days");
      if (!settings.colourCodePrices) {
        els.demoPrice.removeAttribute("data-affordable-tier");
        els.hoverDemo.removeAttribute("data-affordable-tier");
      }
    }

    renderStrictDemo();
  }

  function renderStrictDemo() {
    // A small "999-style" price and its strict round-up, in the display currency.
    const base = demoPrice() / 5;
    const digits = Math.max(1, Math.floor(Math.log10(base)));
    const step = Math.pow(10, digits - 1);
    const rounded = Math.ceil(base / step) * step;
    const small = rounded - (rounded >= 1000 ? Math.max(1, step / 10) : step / 100);
    const shown = settings.strictPriceMode ? rounded : small;
    els.strictDemo.textContent = UI.formatAmount(shown, displayCurrency());
    if (settings.strictPriceMode) {
      els.strictDemo.title = `Original price: ${UI.formatAmount(small, displayCurrency())}`;
    } else {
      els.strictDemo.removeAttribute("title");
    }
    if (settings.salary) {
      const result = earnTime(shown);
      els.strictDemo.setAttribute("data-affordable", result.label);
      if (settings.colourCodePrices) els.strictDemo.setAttribute("data-affordable-tier", String(result.tier));
      else els.strictDemo.removeAttribute("data-affordable-tier");
    }
  }

  function renderBudget() {
    if (document.activeElement !== els.budget) {
      els.budget.value = settings.budget == null ? "" : String(settings.budget);
    }
    els.budgetClear.hidden = settings.budget == null || settings.budget === "";

    if (settings.budget && settings.salary) {
      const price = Math.round(settings.budget * 1.6);
      const result = earnTime(price);
      els.budgetDemo.setAttribute("data-affordable", result.label);
      if (!els.budgetDemo.hasAttribute("data-affordable-over")) {
        els.budgetDemo.setAttribute("data-affordable-over", "");
      }
      els.budgetDemo.textContent = UI.formatAmount(price, displayCurrency());
      els.budgetExampleRow.hidden = false;
    } else {
      els.budgetExampleRow.hidden = true;
    }
  }

  function renderSites() {
    els.siteList.innerHTML = "";
    const sites = (Affordable.SITES || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    for (const s of sites) {
      const li = document.createElement("li");
      li.textContent = s.region ? `${s.name} · ${s.region}` : s.name;
      els.siteList.appendChild(li);
    }
  }

  function renderOffSites() {
    els.offSiteList.innerHTML = "";
    const list = settings.disabledSites || [];
    els.offSitesEmpty.hidden = list.length > 0;
    for (const host of list) {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.className = "host num";
      span.textContent = host;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = "Turn back on";
      btn.setAttribute("aria-label", `Turn Affordable back on for ${host}`);
      btn.addEventListener("click", async () => {
        const next = (settings.disabledSites || []).filter((h) => h !== host);
        const ok = await save({ disabledSites: next }, "disabledSites", 0);
        if (ok) {
          settings.disabledSites = next;
          renderOffSites();
        }
      });
      li.append(span, btn);
      els.offSiteList.appendChild(li);
    }
  }

  function renderToggles() {
    els.segTime.setAttribute("aria-pressed", String(!settings.percentageMode));
    els.segPct.setAttribute("aria-pressed", String(!!settings.percentageMode));
    els.hoverSwitch.checked = !!settings.hoverMode;
    els.colourSwitch.checked = !!settings.colourCodePrices;
    els.strictSwitch.checked = !!settings.strictPriceMode;
    els.globalSwitch.checked = !!settings.disabled;
  }

  function renderPayInputs() {
    if (document.activeElement !== els.salary) {
      els.salary.value = settings.salary == null ? "" : String(settings.salary);
    }
    if (document.activeElement !== els.workDays) {
      els.workDays.value = String(settings.workDays ?? 22);
    }
    if (document.activeElement !== els.workHours) {
      els.workHours.value = String(settings.workHours ?? 8);
    }
    if (els.currency.value !== (settings.currency || "")) {
      els.currency.value = settings.currency || "";
    }
  }

  function renderAll() {
    renderSymbols();
    renderPayInputs();
    renderPayExample();
    renderDemo();
    renderBudget();
    renderSites();
    renderOffSites();
    renderToggles();
  }

  /* ---------- welcome ---------- */

  function renderWelcomeResult() {
    const n = UI.parseAmount(els.welcomeSalary.value);
    if (!isFinite(n) || n <= 0) {
      els.welcomeResult.hidden = true;
      els.welcomeDone.disabled = true;
      return;
    }
    const preview = Object.assign({}, settings, {
      salary: n,
      currency: els.welcomeCurrency.value
    });
    const result = Affordable.earnTime(samplePrice(), preview);
    const days = result.minutes / (Math.max(1, (preview.workHours || 8)) * 60);
    UI.renderStrip(els.welcomeStrip, days, preview.workDays || 22, { maxRows: 3 });
    els.welcomePhrase.innerHTML = "";
    const strong = document.createElement("span");
    strong.className = "num";
    strong.textContent = result.phrase;
    els.welcomePhrase.append(`On ${UI.formatAmount(samplePrice(), preview.currency || UI.suggestedCurrency())}: `, strong, ".");
    els.welcomeResult.hidden = false;
    els.welcomeDone.disabled = false;
  }

  function initWelcome() {
    document.body.classList.add("is-welcome");
    els.welcome.hidden = false;
    fillCurrencySelect(els.welcomeCurrency);
    els.welcomeCurrency.value = settings.currency || UI.suggestedCurrency() || "";
    renderSymbols();

    els.welcomeSalary.addEventListener("input", renderWelcomeResult);
    els.welcomeCurrency.addEventListener("change", () => {
      els.welcomeCur.textContent = UI.currencySymbol(els.welcomeCurrency.value);
      renderWelcomeResult();
    });
    els.welcomeCur.textContent = UI.currencySymbol(els.welcomeCurrency.value);

    els.welcomeDone.addEventListener("click", async () => {
      const n = UI.parseAmount(els.welcomeSalary.value);
      if (!isFinite(n) || n <= 0) return;
      els.welcomeDone.disabled = true;
      const ok = await save({ salary: n, currency: els.welcomeCurrency.value }, "welcome", 0);
      els.welcomeDone.disabled = false;
      if (!ok) return;
      settings.salary = n;
      settings.currency = els.welcomeCurrency.value;
      closeWelcome();
    });

    els.welcomeSkip.addEventListener("click", closeWelcome);
    els.welcomeSalary.focus();
  }

  function closeWelcome() {
    els.welcome.hidden = true;
    document.body.classList.remove("is-welcome");
    renderAll();
    els.main.scrollIntoView();
    document.querySelector(".page-title").setAttribute("tabindex", "-1");
    document.querySelector(".page-title").focus({ preventScroll: true });
  }

  /* ---------- events ---------- */

  function wireAmountField(el, key, validate) {
    el.addEventListener("input", () => {
      const raw = el.value.trim();
      if (raw === "") {
        save({ [key]: null }, key).then((ok) => {
          if (ok) {
            settings[key] = null;
            renderAll();
          }
        });
        return;
      }
      const n = UI.parseAmount(raw);
      if (!isFinite(n) || !validate(n)) return;
      save({ [key]: n }, key).then((ok) => {
        if (ok) {
          settings[key] = n;
          renderAll();
        }
      });
    });
  }

  wireAmountField(els.salary, "salary", (n) => n > 0);
  wireAmountField(els.workDays, "workDays", (n) => n >= 1 && n <= 31 && Number.isInteger(n));
  wireAmountField(els.workHours, "workHours", (n) => n >= 1 && n <= 24);
  wireAmountField(els.budget, "budget", (n) => n > 0);

  els.budgetClear.addEventListener("click", async () => {
    els.budget.value = "";
    const ok = await save({ budget: null }, "budget", 0);
    if (ok) {
      settings.budget = null;
      renderBudget();
    }
    els.budget.focus();
  });

  els.currency.addEventListener("change", async () => {
    const code = els.currency.value;
    const ok = await save({ currency: code }, "currency", 0);
    if (ok) {
      settings.currency = code;
      renderAll();
    }
  });

  function setPercentageMode(on) {
    save({ percentageMode: on }, "percentageMode", 0).then((ok) => {
      if (ok) settings.percentageMode = on;
      renderToggles();
      renderDemo();
    });
  }
  els.segTime.addEventListener("click", () => setPercentageMode(false));
  els.segPct.addEventListener("click", () => setPercentageMode(true));

  function wireSwitch(el, key, after) {
    el.addEventListener("change", () => {
      const on = el.checked;
      save({ [key]: on }, key, 0).then((ok) => {
        if (ok) {
          settings[key] = on;
        } else {
          el.checked = !on;
        }
        renderToggles();
        if (after && ok) after();
      });
    });
  }

  wireSwitch(els.hoverSwitch, "hoverMode");
  wireSwitch(els.colourSwitch, "colourCodePrices", renderDemo);
  wireSwitch(els.strictSwitch, "strictPriceMode", renderStrictDemo);
  wireSwitch(els.globalSwitch, "disabled");

  /* ---------- init ---------- */

  (async () => {
    settings = await Affordable.loadSettings();
    fillCurrencySelect(els.currency);
    renderAll();
    if (isWelcome) initWelcome();

    if (typeof Affordable.onSettingsChange === "function") {
      Affordable.onSettingsChange((next) => {
        settings = Object.assign({}, settings, next);
        renderAll();
        if (isWelcome && !els.welcome.hidden) renderWelcomeResult();
      });
    }
  })();
})();
