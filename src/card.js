/* Affordable: the card that opens beside a badged price.
 *
 * Pointing at or focusing a price with a note opens one small card with the
 * working month drawn as its real work days, the days this price costs filling
 * in, the time in words, the share of pay, the shop's own price when strict
 * prices rounded it, and how far over budget it is.
 *
 * One card per page, in a closed shadow root on <html>, created on first use.
 * Listeners are delegated on the document; none are added per price. Reads the
 * engine's Affordable.priceInfo(element). Classic script, no network.
 */
(() => {
  'use strict';

  if (globalThis.__affordableCard) return;
  globalThis.__affordableCard = true;

  const PRICE = '[data-affordable]';
  const ACTIVE = 'data-affordable-active';
  const OPEN_DELAY = 300;   // sweeping across a grid opens nothing
  const MOVE_DELAY = 90;    // once a card is open, the next price follows quickly
  const MARGIN = 8;

  let host = null;
  let ui = null;
  let shown = null;         // price the card is showing
  let pointed = null;       // price under the pointer
  let focused = null;       // price inside the focused element
  let dismissed = null;     // price closed with Escape, until the pointer leaves it
  let openTimer = 0;
  let lastTarget = null;
  let cover = null;         // prices under an overlay link, with their boxes

  /* ---------- which price ---------- */

  function priceOf(node) {
    return node instanceof Element ? node.closest(PRICE) : null;
  }

  /* Shops often lay a transparent link over a whole product card. The pointer
     then sits on the link, not the price. On entering such an element, note
     the few prices in the card it covers and where they are; moving inside it
     then needs only arithmetic, no hit test and no layout. */
  let coverStale = false;
  function coveredPrices(target) {
    coverStale = false;
    let node = target;
    for (let i = 0; i < 4 && node && node !== document.body; i++) {
      const found = node.querySelectorAll(PRICE);
      if (found.length) return found.length <= 8 ? Array.from(found, (el) => ({ el, rect: el.getBoundingClientRect() })) : null;
      node = node.parentElement;
    }
    return null;
  }

  function priceUnder(x, y) {
    for (const { el, rect } of cover) {
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return el;
    }
    return null;
  }

  /* The attribute lets CSS reveal an over-budget price and show the note in
     hover mode even when an overlay link takes the real :hover. */
  let marked = null;
  function markActive() {
    const next = pointed || focused;
    if (next === marked) return;
    if (marked) marked.removeAttribute(ACTIVE);
    if (next) next.setAttribute(ACTIVE, '');
    marked = next;
  }

  function point(price) {
    if (price === pointed) return;
    pointed = price;
    if (dismissed && dismissed !== price) dismissed = null;
    markActive();
    want(pointed || focused, shown ? MOVE_DELAY : OPEN_DELAY);
  }

  function want(price, delay) {
    clearTimeout(openTimer);
    openTimer = 0;
    if (!price || price === dismissed) { close(); return; }
    if (price === shown) return;
    openTimer = setTimeout(() => { openTimer = 0; open(price); }, delay);
  }

  /* ---------- events, all on the document ---------- */

  function onOver(event) {
    if (event.pointerType === 'touch') return;
    const target = event.target;
    const price = priceOf(target);
    lastTarget = target;
    cover = price ? null : coveredPrices(target);
    point(price || (cover ? priceUnder(event.clientX, event.clientY) : null));
  }

  function onMove(event) {
    // Reopen after a scroll or a blur closed the card under a resting pointer.
    if (pointed && !shown && !openTimer && pointed !== dismissed) want(pointed, OPEN_DELAY);
    if (!cover || event.target !== lastTarget) return;
    if (coverStale) cover = coveredPrices(lastTarget) || [];  // the page scrolled under the pointer
    point(priceUnder(event.clientX, event.clientY));
  }

  function onOut(event) {
    if (!event.relatedTarget) { lastTarget = null; cover = null; point(null); }
  }

  function onFocusIn(event) {
    const target = event.target;
    // The price can sit inside the focused link, or beside an overlay link that covers the card.
    let price = priceOf(target);
    if (!price && target instanceof Element && target !== document.body) {
      price = target.querySelector(PRICE);
      if (!price) { const near = coveredPrices(target); price = near && near.length ? near[0].el : null; }
    }
    focused = price;
    markActive();
    if (focused && target.matches(':focus-visible')) want(focused, MOVE_DELAY);
  }

  function onFocusOut() {
    focused = null;
    markActive();
    if (!pointed) want(null, 0);
  }

  function onKey(event) {
    if (event.key !== 'Escape' || !shown) return;
    dismissed = shown;
    close();
  }

  function onScroll() { cover = null; lastTarget = null; close(); }

  const options = { capture: true, passive: true };
  document.addEventListener('pointerover', onOver, options);
  document.addEventListener('pointermove', onMove, options);
  document.addEventListener('pointerout', onOut, options);
  document.addEventListener('focusin', onFocusIn, options);
  document.addEventListener('focusout', onFocusOut, options);
  document.addEventListener('keydown', onKey, true);
  addEventListener('scroll', () => { coverStale = true; }, options);

  /* Let the entrance play while the page loads, then stop it, so a shop that
     re-renders its prices later never makes the notes blink. */
  const settle = () => setTimeout(() => document.documentElement.setAttribute('data-affordable-settled', ''), 1500);
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { once: true });

  /* ---------- the card ---------- */

  const STYLE = `
    :host { all: initial; }
    .card {
      --ink: #15243B; --ink-2: #4A596E; --paper: #FFFFFF; --slot: rgba(21, 36, 59, 0.1);
      --line: rgba(21, 36, 59, 0.12); --red: #B3211F; --fill: #15243B;
      position: fixed; top: 0; left: 0;
      box-sizing: border-box; width: 214px; padding: 10px 12px 11px;
      font: 400 12px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: var(--ink); background: var(--paper);
      border: 1px solid var(--line); border-radius: 8px;
      box-shadow: 0 1px 2px rgba(10, 20, 35, 0.08), 0 6px 18px rgba(10, 20, 35, 0.14);
      pointer-events: none; visibility: hidden; opacity: 0;
      text-align: left; letter-spacing: 0; text-transform: none; -webkit-font-smoothing: antialiased;
      text-wrap: pretty;
    }
    .card.dark {
      --ink: #E9EEF5; --ink-2: #A7B3C4; --paper: #182233; --slot: rgba(233, 238, 245, 0.12);
      --line: rgba(233, 238, 245, 0.16); --red: #FF8A80; --fill: #E9EEF5;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 10px 28px rgba(0, 0, 0, 0.5);
    }
    .card.open { visibility: visible; opacity: 1; }
    .time { font-size: 16px; font-weight: 650; line-height: 1.2; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
    .share { margin-top: 1px; color: var(--ink-2); }
    .extra { display: flex; align-items: center; gap: 6px; margin-top: 8px; color: var(--ink-2); font-size: 11.5px; }
    .tokens { display: flex; gap: 3px; }
    .tokens i { width: 10px; height: 4px; border-radius: 1px; background: var(--fill); }
    .month { display: flex; gap: 5px; margin-top: 8px; }
    .week { display: flex; gap: 2px; }
    .day {
      position: relative; width: 5px; height: calc(var(--h) * 3px - 1px); overflow: hidden;
      border-radius: 1.5px; background: var(--slot);
    }
    .day b {
      position: absolute; top: 0; left: 0; right: 0; height: calc(var(--f) * 100%);
      background: repeating-linear-gradient(to bottom, var(--fill) 0 2px, transparent 0 3px);
      transform-origin: top;
    }
    .card.over { --fill: var(--red); }
    .card.over .tokens i { background: var(--red); }
    .card.over .time { color: var(--red); }
    .lines { margin-top: 8px; padding-top: 7px; border-top: 1px solid var(--line); display: grid; gap: 3px; }
    .lines:empty { display: none; }
    .lines p { margin: 0; }
    .lines .warn { color: var(--red); font-weight: 600; }
    @media (prefers-reduced-motion: no-preference) {
      .card.open { animation: rise 140ms cubic-bezier(0.2, 0.7, 0.3, 1); }
      .card.open .day b { animation: fill 220ms cubic-bezier(0.3, 0.7, 0.3, 1) both; animation-delay: calc(var(--i) * 12ms); }
    }
    @keyframes rise { from { opacity: 0; transform: translateY(3px); } }
    @keyframes fill { from { transform: scaleY(0); } }
  `;

  function build() {
    host = document.createElement('affordable-card');
    host.setAttribute('style', 'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; z-index: 2147483647 !important; pointer-events: none !important; display: block !important;');
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${STYLE}</style>
      <div class="card" part="card">
        <div class="time"></div>
        <div class="share"></div>
        <div class="extra" hidden><span class="tokens"></span><span class="extra-text"></span></div>
        <div class="month"></div>
        <div class="lines"></div>
      </div>`;
    const card = root.querySelector('.card');
    ui = {
      card,
      time: card.querySelector('.time'),
      share: card.querySelector('.share'),
      extra: card.querySelector('.extra'),
      tokens: card.querySelector('.tokens'),
      extraText: card.querySelector('.extra-text'),
      month: card.querySelector('.month'),
      lines: card.querySelector('.lines'),
      shape: '',
      days: [],
    };
  }

  function drawMonth(workDays, workHours, days) {
    const shape = `${workDays}x${workHours}`;
    if (shape !== ui.shape) {
      ui.shape = shape;
      ui.month.textContent = '';
      ui.days = [];
      const perWeek = Math.min(7, Math.max(1, Math.round(workDays / 4.345)));
      let week = null;
      for (let d = 0; d < workDays; d++) {
        if (d % perWeek === 0) {
          week = document.createElement('span');
          week.className = 'week';
          ui.month.append(week);
        }
        const day = document.createElement('span');
        day.className = 'day';
        day.style.setProperty('--h', Math.min(12, Math.ceil(workHours)));
        const fill = document.createElement('b');
        day.append(fill);
        week.append(day);
        ui.days.push(fill);
      }
      const width = Math.max(3, Math.floor((188 - (Math.ceil(workDays / perWeek) - 1) * 5 - (workDays - Math.ceil(workDays / perWeek)) * 2) / workDays));
      for (const fill of ui.days) fill.parentElement.style.width = `${width}px`;
    }
    let months = Math.floor(days / workDays + 1e-9);
    let rest = days - months * workDays;
    if (months > 0 && rest < 1e-6) { months -= 1; rest = workDays; }
    ui.extra.hidden = months === 0;
    ui.tokens.textContent = '';
    for (let i = 0; i < Math.min(months, 12); i++) ui.tokens.append(document.createElement('i'));
    ui.extraText.textContent = months ? `${months === 1 ? 'A full month' : `${months} full months`}, then` : '';
    let order = 0;
    ui.days.forEach((fill, i) => {
      const f = Math.max(0, Math.min(1, rest - i));
      fill.style.setProperty('--f', f.toFixed(3));
      fill.style.setProperty('--i', f > 0 ? order++ : 0);
    });
  }

  function money(value, currency) {
    try {
      return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
        style: 'currency', currency, currencyDisplay: 'narrowSymbol',
        maximumFractionDigits: Number.isInteger(value) || value >= 1000 ? 0 : 2,
      }).format(value);
    } catch (error) {
      return String(Math.round(value));
    }
  }

  function line(text, warn) {
    const p = document.createElement('p');
    p.textContent = text;
    if (warn) p.className = 'warn';
    ui.lines.append(p);
  }

  /* Dark card on dark pages: judge by the first solid background behind the price. */
  const darkness = new WeakMap();
  function isDarkBehind(el) {
    if (!darkness.has(el)) darkness.set(el, findDark(el));
    return darkness.get(el);
  }
  function findDark(el) {
    for (let node = el, i = 0; node && node.nodeType === 1 && i < 12; node = node.parentElement, i++) {
      const bg = getComputedStyle(node).backgroundColor;
      const m = bg.match(/[\d.]+/g);
      if (m && (m.length < 4 || Number(m[3]) > 0.5)) {
        const [r, g, b] = m.map(Number);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
      }
    }
    return false;
  }

  function open(price) {
    if (!price.isConnected) return;
    const A = globalThis.Affordable;
    const info = A && typeof A.priceInfo === 'function' ? A.priceInfo(price) : null;
    if (!info || !info.time || !info.time.label) { close(); return; }
    if (!host) build();
    if (!host.isConnected) document.documentElement.append(host);

    const s = info.settings || {};
    const workDays = Math.round(Math.min(31, Math.max(1, Number(s.workDays) || 22)));
    const workHours = Math.min(24, Math.max(1, Number(s.workHours) || 8));
    const currency = s.currency || info.currency;
    const days = info.time.minutes / 60 / workHours;

    // The note beside the price is short ("7.2 months"); here there is room for the long form.
    const words = (info.time.phrase || info.time.label).replace(/ of work$/, '');
    ui.time.textContent = info.upper ? `From ${words}` : words;
    ui.share.textContent = `of work, ${info.time.percent} of a month’s pay`;
    drawMonth(workDays, workHours, days);
    ui.lines.textContent = '';
    if (info.upper) line(`From ${money(info.amount, currency)} to ${money(info.upper, currency)}, timed at the lower price`);
    if (info.original) line(`Shop price ${info.original}, rounded up`);
    if (info.over) line(`${money(info.over, currency)} over your ${s.budget ? money(s.budget, currency) + ' ' : ''}budget`, true);

    const card = ui.card;
    card.classList.toggle('over', Boolean(info.over));
    card.classList.toggle('dark', isDarkBehind(price));
    card.classList.remove('open');

    // Measure, then place above the price, where it covers the product picture
    // rather than the struck-off price, the discount or Add to cart beside and
    // below it. Below only when there is no room above; always in the window.
    const rect = price.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    let top = rect.top - MARGIN - height;
    if (top < MARGIN) top = rect.bottom + MARGIN;
    top = Math.max(MARGIN, Math.min(top, innerHeight - height - MARGIN));
    const left = Math.max(MARGIN, Math.min(rect.left, innerWidth - width - MARGIN));
    card.style.transform = '';
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    void card.offsetWidth; // restart the opening animation
    card.classList.add('open');

    if (!shown) {
      addEventListener('scroll', onScroll, options);
      addEventListener('resize', onScroll, options);
      addEventListener('blur', onScroll, options);
    }
    shown = price;
  }

  function close() {
    clearTimeout(openTimer);
    openTimer = 0;
    if (!shown) return;
    shown = null;
    ui.card.classList.remove('open');
    removeEventListener('scroll', onScroll, options);
    removeEventListener('resize', onScroll, options);
    removeEventListener('blur', onScroll, options);
  }
})();
