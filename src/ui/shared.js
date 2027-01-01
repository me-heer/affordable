/* Affordable — shared UI helpers for popup.html and settings.html.
   Classic script; exposes window.AffordableUI. Depends on the engine's
   window.Affordable being loaded first. */
"use strict";

window.AffordableUI = (() => {
  const CHECK_SVG =
    '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ALERT_SVG =
    '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.6"/><path d="M8 5v3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11" r="1" fill="currentColor"/></svg>';

  /* Region (from the browser locale) -> ISO currency, for the suggested pick. */
  const REGION_CURRENCY = {
    IN: "INR", US: "USD", GB: "GBP", EU: "EUR", DE: "EUR", FR: "EUR", IT: "EUR",
    ES: "EUR", NL: "EUR", PT: "EUR", IE: "EUR", BE: "EUR", AT: "EUR", FI: "EUR",
    GR: "EUR", JP: "JPY", CN: "CNY", HK: "HKD", SG: "SGD", AU: "AUD", NZ: "NZD",
    CA: "CAD", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK",
    HU: "HUF", RO: "RON", TR: "TRY", RU: "RUB", UA: "UAH", ZA: "ZAR", NG: "NGN",
    KE: "KES", EG: "EGP", MA: "MAD", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD",
    IL: "ILS", BR: "BRL", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
    PH: "PHP", ID: "IDR", MY: "MYR", TH: "THB", VN: "VND", BD: "BDT", PK: "PKR",
    LK: "LKR", NP: "NPR", KR: "KRW", TW: "TWD"
  };

  const COMMON_CURRENCIES = [
    "INR", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "SGD",
    "HKD", "NZD", "SEK", "NOK", "DKK", "ZAR", "AED", "SAR", "BRL", "MXN",
    "KRW", "THB", "MYR", "IDR", "PHP", "VND", "TRY", "PLN", "TWD"
  ];

  function browserRegion() {
    const lang = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    const m = lang.match(/[-_]([A-Za-z]{2})\b/);
    return m ? m[1].toUpperCase() : "";
  }

  function suggestedCurrency() {
    return REGION_CURRENCY[browserRegion()] || "";
  }

  function currencyName(code) {
    try {
      const name = new Intl.DisplayNames(navigator.languages || [navigator.language], { type: "currency" }).of(code);
      return name ? `${name} (${code})` : code;
    } catch (e) {
      return code;
    }
  }

  function currencySymbol(code) {
    if (!code) return "";
    try {
      const parts = new Intl.NumberFormat(navigator.languages || [navigator.language], {
        style: "currency", currency: code, currencyDisplay: "narrowSymbol"
      }).formatToParts(0);
      const sym = parts.find((p) => p.type === "currency");
      return sym ? sym.value : code;
    } catch (e) {
      return code;
    }
  }

  function formatAmount(value, currencyCode) {
    const n = Number(value);
    if (!isFinite(n)) return String(value);
    try {
      if (currencyCode) {
        return new Intl.NumberFormat(navigator.languages || [navigator.language], {
          style: "currency", currency: currencyCode, maximumFractionDigits: n % 1 ? 2 : 0
        }).format(n);
      }
      return new Intl.NumberFormat(navigator.languages || [navigator.language], {
        maximumFractionDigits: n % 1 ? 2 : 0
      }).format(n);
    } catch (e) {
      return String(n);
    }
  }

  /* Parse a money field: strips grouping, spaces and currency symbols. */
  function parseAmount(raw) {
    if (raw == null) return NaN;
    const cleaned = String(raw).replace(/[^0-9.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
    if (cleaned === "" || cleaned === "-") return NaN;
    return Number(cleaned);
  }

  /* ----- save status pill ----- */
  function createSaveStatus(el) {
    let hideTimer = null;
    return {
      saving() {
        clearTimeout(hideTimer);
        el.classList.add("show");
        el.classList.remove("error");
        el.innerHTML = "Saving…";
      },
      saved() {
        clearTimeout(hideTimer);
        el.classList.add("show");
        el.classList.remove("error");
        el.innerHTML = CHECK_SVG + "<span>Saved</span>";
        hideTimer = setTimeout(() => el.classList.remove("show"), 1800);
      },
      error(message) {
        clearTimeout(hideTimer);
        el.classList.add("show");
        el.classList.add("error");
        el.innerHTML = ALERT_SVG + "<span></span>";
        el.lastElementChild.textContent = message || "Couldn’t save. Try again.";
      }
    };
  }

  /* Save a patch, debounced per key, reporting to a save-status pill. */
  function createSaver(status) {
    const timers = new Map();
    return function save(patch, key, delay = 450) {
      key = key || Object.keys(patch).join(",");
      clearTimeout(timers.get(key));
      return new Promise((resolve) => {
        timers.set(key, setTimeout(async () => {
          try {
            status && status.saving();
            await Affordable.saveSettings(patch);
            status && status.saved();
            resolve(true);
          } catch (e) {
            status && status.error();
            resolve(false);
          }
        }, delay));
      });
    };
  }

  /* ----- working-month strip -----
     Renders rows of `workDays` ticks; a price fills the days it costs.
     daysFloat can exceed a month: extra full rows are added, capped. */
  function renderStrip(container, daysFloat, workDays, options) {
    const maxRows = (options && options.maxRows) || 3;
    container.innerHTML = "";
    container.classList.add("strip");
    container.setAttribute("aria-hidden", "true");

    const total = Math.max(0, daysFloat || 0);
    const fullMonths = Math.floor(total / workDays);
    const rem = total - fullMonths * workDays;
    const shownMonths = Math.min(fullMonths, maxRows - 1);
    const hiddenMonths = fullMonths - shownMonths;

    const rowCount = total === 0 ? 1 : Math.min(maxRows, fullMonths + (rem > 0.004 || fullMonths === 0 ? 1 : 0));
    let tickIndex = 0;
    for (let r = 0; r < rowCount; r++) {
      const row = document.createElement("div");
      row.className = "strip-row";
      for (let d = 0; d < workDays; d++) {
        const tick = document.createElement("span");
        tick.className = "tick";
        tick.style.setProperty("--i", Math.min(tickIndex++, 40));
        if (r < fullMonths) {
          tick.classList.add("on");
        } else if (r === fullMonths) {
          if (d < Math.floor(rem)) tick.classList.add("on");
          else if (d === Math.floor(rem) && rem % 1 > 0.004) {
            tick.classList.add("part");
            tick.style.setProperty("--p", (rem % 1).toFixed(2));
          }
        }
        row.appendChild(tick);
      }
      container.appendChild(row);
    }
    return { hiddenMonths, fullMonths, rem };
  }

  /* Short hostname for display: strips www. */
  function shortHost(hostname) {
    return (hostname || "").replace(/^www\./, "");
  }

  async function getActiveTab() {
    try {
      if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return null;
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs && tabs[0] ? tabs[0] : null;
    } catch (e) {
      return null;
    }
  }

  /* Site situation for the popup:
     { kind: 'no-url' | 'unsupported' | 'supported', hostname, site } */
  async function currentSite() {
    const tab = await getActiveTab();
    let url = null;
    try {
      url = tab && tab.url ? new URL(tab.url) : null;
    } catch (e) {
      url = null;
    }
    if (!url || !/^https?:$/.test(url.protocol)) return { kind: "no-url", hostname: "", site: null };
    const hostname = url.hostname;
    const site = typeof Affordable.siteFor === "function" ? Affordable.siteFor(hostname) : null;
    return { kind: site ? "supported" : "unsupported", hostname, site };
  }

  function openSettingsPage() {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open("settings.html", "_blank");
    }
  }

  return {
    CHECK_SVG, ALERT_SVG,
    REGION_CURRENCY, COMMON_CURRENCIES,
    browserRegion, suggestedCurrency, currencyName, currencySymbol,
    formatAmount, parseAmount,
    createSaveStatus, createSaver, renderStrip,
    shortHost, getActiveTab, currentSite, openSettingsPage
  };
})();
