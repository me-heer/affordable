/* Affordable — popup logic. Classic script; expects window.Affordable
   (engine) and window.AffordableUI (shared.js) to be loaded first. */
"use strict";

(() => {
  const UI = window.AffordableUI;
  const $ = (id) => document.getElementById(id);

  const els = {
    saveStatus: $("saveStatus"),
    openSettings: $("openSettings"),
    siteHost: $("siteHost"),
    siteState: $("siteState"),
    siteExtra: $("siteExtra"),
    siteSwitch: $("siteSwitch"),
    siteSwitchWrap: $("siteSwitchWrap"),
    globalSwitch: $("globalSwitch"),
    salary: $("salary"),
    salaryCur: $("salaryCur"),
    calcAmount: $("calcAmount"),
    calcCur: $("calcCur"),
    calcResult: $("calcResult"),
    calcStrip: $("calcStrip"),
    calcPhrase: $("calcPhrase"),
    calcPct: $("calcPct"),
    calcEmpty: $("calcEmpty"),
    segTime: $("segTime"),
    segPct: $("segPct"),
    hoverSwitch: $("hoverSwitch"),
    colourSwitch: $("colourSwitch"),
    allSettings: $("allSettings")
  };

  let settings = null;
  let site = { kind: "no-url", hostname: "", site: null };
  const status = UI.createSaveStatus(els.saveStatus);
  const save = UI.createSaver(status);

  function displayCurrency() {
    return settings.currency || UI.suggestedCurrency() || "";
  }

  function renderCurrencySymbols() {
    const sym = UI.currencySymbol(displayCurrency());
    els.salaryCur.textContent = sym;
    els.calcCur.textContent = sym;
  }

  function renderSite() {
    const host = UI.shortHost(site.hostname);
    els.siteExtra.hidden = true;

    if (site.kind === "no-url") {
      els.siteHost.textContent = "This page";
      els.siteState.textContent = "Affordable can’t read this page.";
      els.siteSwitch.disabled = true;
      els.siteSwitch.checked = false;
      return;
    }

    els.siteHost.textContent = host;
    els.siteHost.title = site.hostname;

    if (site.kind === "unsupported") {
      els.siteState.textContent = "Not a supported shop.";
      els.siteSwitch.disabled = true;
      els.siteSwitch.checked = false;
      els.siteExtra.hidden = false;
      els.siteExtra.innerHTML = "";
      const link = document.createElement("a");
      link.href = "https://github.com/me-heer/affordable/issues/new";
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "Ask for this shop to be supported";
      els.siteExtra.appendChild(link);
      return;
    }

    els.siteSwitch.disabled = false;
    const offHere = settings.disabledSites.includes(site.hostname);
    els.siteSwitch.checked = !offHere;
    els.siteState.textContent = offHere ? "Paused on this site." : "Supported shop.";
  }

  function renderPauseState() {
    document.body.classList.toggle("paused", !!settings.disabled);
    els.globalSwitch.checked = !!settings.disabled;
    if (settings.disabled) {
      els.siteExtra.hidden = false;
      els.siteExtra.textContent = "Paused everywhere. Prices show as usual.";
    }
  }

  function renderPay() {
    if (document.activeElement !== els.salary) {
      els.salary.value = settings.salary == null ? "" : String(settings.salary);
    }
    document.body.classList.toggle("no-salary", !settings.salary);
  }

  function renderDisplay() {
    els.segTime.setAttribute("aria-pressed", String(!settings.percentageMode));
    els.segPct.setAttribute("aria-pressed", String(!!settings.percentageMode));
    els.hoverSwitch.checked = !!settings.hoverMode;
    els.colourSwitch.checked = !!settings.colourCodePrices;
  }

  function calcDays(result) {
    const minutesPerDay = Math.max(1, (settings.workHours || 8) * 60);
    return result.minutes / minutesPerDay;
  }

  function renderCalc() {
    const amount = UI.parseAmount(els.calcAmount.value);
    const hasAmount = isFinite(amount) && amount > 0;
    if (!settings.salary || !hasAmount) {
      els.calcResult.hidden = true;
      els.calcEmpty.hidden = false;
      els.calcEmpty.textContent = settings.salary
        ? "Enter a price to see the work it costs."
        : "Enter your monthly pay above, then a price here.";
      return;
    }
    const result = Affordable.earnTime(amount, settings);
    const days = calcDays(result);
    UI.renderStrip(els.calcStrip, days, settings.workDays || 22, { maxRows: 3 });
    els.calcPhrase.textContent = result.label;
    els.calcPct.textContent = `${result.percent} of your monthly pay`;
    els.calcResult.hidden = false;
    els.calcEmpty.hidden = true;
  }

  function renderAll() {
    renderCurrencySymbols();
    renderSite();
    renderPauseState();
    renderPay();
    renderDisplay();
    renderCalc();
  }

  /* ---------- events ---------- */

  els.salary.addEventListener("input", () => {
    const raw = els.salary.value.trim();
    if (raw === "") {
      save({ salary: null }, "salary").then(() => {
        settings.salary = null;
        renderPay();
        renderCalc();
      });
      return;
    }
    const n = UI.parseAmount(raw);
    if (!isFinite(n) || n <= 0) return;
    save({ salary: n }, "salary").then((ok) => {
      if (ok) {
        settings.salary = n;
        renderPay();
        renderCalc();
      }
    });
  });

  els.calcAmount.addEventListener("input", renderCalc);

  els.siteSwitch.addEventListener("change", () => {
    if (site.kind !== "supported") return;
    const list = settings.disabledSites.filter((h) => h !== site.hostname);
    if (!els.siteSwitch.checked) list.push(site.hostname);
    save({ disabledSites: list }, "sites", 0).then((ok) => {
      if (ok) {
        settings.disabledSites = list;
      } else {
        els.siteSwitch.checked = !els.siteSwitch.checked;
      }
      renderSite();
    });
  });

  els.globalSwitch.addEventListener("change", () => {
    const paused = els.globalSwitch.checked;
    save({ disabled: paused }, "disabled", 0).then((ok) => {
      if (ok) {
        settings.disabled = paused;
      } else {
        els.globalSwitch.checked = !paused;
      }
      renderPauseState();
    });
  });

  function setPercentageMode(on) {
    save({ percentageMode: on }, "percentageMode", 0).then((ok) => {
      if (ok) settings.percentageMode = on;
      renderDisplay();
    });
  }
  els.segTime.addEventListener("click", () => setPercentageMode(false));
  els.segPct.addEventListener("click", () => setPercentageMode(true));

  els.hoverSwitch.addEventListener("change", () => {
    const on = els.hoverSwitch.checked;
    save({ hoverMode: on }, "hoverMode", 0).then((ok) => {
      if (ok) settings.hoverMode = on;
      renderDisplay();
    });
  });

  els.colourSwitch.addEventListener("change", () => {
    const on = els.colourSwitch.checked;
    save({ colourCodePrices: on }, "colourCodePrices", 0).then((ok) => {
      if (ok) settings.colourCodePrices = on;
      renderDisplay();
    });
  });

  els.openSettings.addEventListener("click", UI.openSettingsPage);
  els.allSettings.addEventListener("click", UI.openSettingsPage);

  /* ---------- init ---------- */

  (async () => {
    settings = await Affordable.loadSettings();
    site = await UI.currentSite();
    renderAll();
    if (!settings.salary) els.salary.focus();

    if (typeof Affordable.onSettingsChange === "function") {
      Affordable.onSettingsChange((next) => {
        settings = Object.assign({}, settings, next);
        renderAll();
      });
    }
  })();
})();
