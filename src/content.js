(() => {
  'use strict';
  const site = Affordable.siteFor(location);
  if (!site) return;
  const domain = Object.keys(site.currencies).find(host => location.hostname.endsWith(host));
  let currency;
  const marker = /[₹$£€¥￥円₺฿₫₱₩]|\b(?:Rs|Rp|RM|R|kr|zł|[A-Z]{3})(?=\s*(?:\d|$|\.))/;
  const ignore = 'script,style,noscript,textarea,select,option,svg,del,s,strike,[contenteditable=true],[role=slider],[role=option],[role=checkbox],.sr-only,.visually-hidden' + (site.skip ? ',' + site.skip : '');
  const exact = /(?:^|[/.#?&=_-])(?:cart|viewcart|shoppingcart|bag|basket|checkout|check-out|payments?|pay|orders?|orderhistory|orderdetails|buy-now)(?:$|[/.#?&=_-])/i;
  const before = /(?:\b(?:save|savings|was|mrp(?:\s*\(inclusive (?:of )?all taxes\))?|m\.r\.p|list price|previous price|original price|regular price|offer price|best price|effective price|get (?:it )?for|resold offers|protection plan at just|price dropped by|up to|upto|under|above|over|cashback(?: worth)?|emi|delivery|shipping|exchange|per \w+)|^(?:(?:grand |cart |order |sub[ -]?)?total(?: amount)?|off)|\d+\s*[x×]|\d\s*[-–—])\s*[.:]*$/i;
  const after = /^(?:[-–—](?!\s*\d+\s*%)|\/|(?:per|each month|for (?:premium )?members?|off(?:$|\s+(?:on exchange|mrp|with))|with(?:$| (?:no interest|(?:a )?coupon|(?:all applicable|bank)\s+offers?))|cashback|minimum spend)\b|list price is)/i;
  const badges = new Map();
  const info = new WeakMap();
  Affordable.priceInfo = element => info.get(element) ?? null;
  const edits = new WeakMap();
  const pending = new Set();
  const restyled = new Set();
  const blocked = new WeakMap();
  const checked = new Set();
  const shadows = new Set();
  let settings, rates, frame, css, removed, active;

  function original(node) {
    const edit = edits.get(node);
    return edit && node.data === edit.value ? edit.old : node.data;
  }

  function invisible(el, style) {
    return style.display === 'none' || style.opacity === '0' ||
      (style.visibility !== 'visible' && !el.closest('[data-affordable-over]')) ||
      style.clipPath.includes('inset(50%') || (style.position === 'absolute' && style.clip !== 'auto');
  }

  function isBlocked(el) {
    const style = getComputedStyle(el);
    return invisible(el, style) || style.textDecorationLine.includes('line-through');
  }

  function hidden(el) {
    if (!checked.has(el)) {
      checked.add(el);
      blocked.set(el, isBlocked(el));
    }
    return blocked.get(el);
  }

  // React often puts a comment and whitespace between a label and its amount.
  function adjacent(el, direction) {
    for (let node = el[direction]; node; node = node[direction]) {
      if (node.nodeType === Node.COMMENT_NODE) continue;
      if (node.nodeType === Node.ELEMENT_NODE && invisible(node, getComputedStyle(node))) continue;
      const text = node.textContent?.trim();
      if (text || node.nodeType === Node.ELEMENT_NODE) return text;
    }
    return '';
  }

  function excluded(el) {
    let invisible = false;
    for (let p = el; p; p = p.parentElement || p.getRootNode().host) {
      if (hidden(p)) invisible = true;
    }
    if (invisible) return true;
    // Amazon puts the price to pay in a colour radio group, immediately
    // after a screen-reader summary ending in “percent savings”.
    if (site.variantPrice && el.closest(site.variantPrice)) return false;
    if (site.breakdown && el.closest('button[aria-expanded] + div')?.previousElementSibling.textContent.trim().startsWith(site.breakdown)) return true;
    if (el.closest('[role=listbox], [role=radiogroup], label:has(input[type=checkbox], input[type=number], input[type=range])')) return true;
    for (let p = el, i = 0; p && p !== document.body && i < 3; p = p.parentElement, i++) {
      const left = adjacent(p, 'previousSibling');
      const right = adjacent(p, 'nextSibling');
      const unit = right.startsWith('/') && site.unitSuffix?.test(right);
      if (before.test(left) || (!unit && after.test(right)) ||
          /^(?:was|list price|previous price|mrp)\b/i.test(p.getAttribute('aria-label'))) return true;
      if (p.parentElement?.childElementCount > 5) break;
    }
    return false;
  }

  // Keep the source nodes: React owns their identity, and a shop may replace
  // just the fraction or the whole amount between two frames.
  function readPrice(el) {
    if (el.childElementCount > 10 || el.textContent.trim().length > 120) return null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        // The percentage can itself be split by React comments. Keep its
        // digits out of both parsing and strict rounding.
        if (/^\s*\(?\d+%\s*off\)?\s*$/i.test(node.textContent)) return NodeFilter.FILTER_REJECT;
        return node.matches(ignore) || hidden(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    const nodes = [];
    let text = '';
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const part = original(node);
      if (/\d$/.test(text) && /^\d\d$/.test(part) && node.parentElement !== el &&
          (node.parentElement.matches('sup, [class*=fraction i], [class*=cent i]') || text.includes('$'))) text += '.';
      nodes.push(node);
      text += part;
    }
    text = text.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
    const bare = site.bare && el.matches(site.bare);
    if (site.glyph) text = text.replaceAll(site.glyph, `${currency} `).replace(/\s+/g, ' ');
    if (site.unitSuffix) text = text.replace(site.unitSuffix, '');
    if (site.soleMRP && el.matches(site.soleMRP)) text = text.replace(/^MRP\s*/i, '');
    // Samsung puts both alternatives in one text node. Only the latter is payable in full.
    if (nodes.length === 1) text = text.replace(/^From\s+₹\s*[\d,.]+\/mo\.\s+or\s+(?=₹)/i, '');
    const price = Affordable.parsePrice(text, { currency, bare });
    if (!price || (bare && price.amount !== Number(el.dataset.price))) return null;
    // A range is usually a filter. Require explicit product-card semantics.
    if (price.upper && (price.upper < price.amount ||
        el.closest('aside, label, [class*=filter i], [class*=facet i], [class*=slider i], [role=group][aria-label*=price i]') ||
        !el.closest('article, [itemprop=price], [class*=price i], [data-testid*=price i], a[href*="/itm/"], a[href*="/item/"]'))) return null;
    return { ...price, text, nodes };
  }

  function findPrice(node, found) {
    let el = node.parentElement;
    if (!el || node.length > 120 || (!marker.test(node.data) && !(site.glyph && node.data.includes(site.glyph)) && !(site.bare && el.matches(site.bare))) || el.closest(ignore)) return;
    for (let i = 0; el && i < 4; i++, el = el.parentElement) {
      if (found.has(el) || el.childElementCount > 10) return;
      const price = readPrice(el);
      if (!price) continue;
      const next = el.nextElementSibling;
      if (/^(?:to|[-–—])$/i.test(adjacent(el, 'nextSibling')) ||
          /^(?:to|[-–—])$/i.test(adjacent(el, 'previousSibling'))) continue;
      if (next && (next.matches('sup, [class*=fraction i], [class*=cent i]') || price.text.includes('$')) && /^\d\d$/.test(next.textContent)) continue;
      if (price.nodes.includes(node) && !excluded(el)) {
        // IndiaMART may wrap the amount separately from its selling unit.
        if (site.unitSuffix) {
          const amount = el.textContent.trim();
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const row = p.textContent.trim();
            if (row === amount) continue;
            if (row.replace(site.unitSuffix, '') === amount) el = p;
            break;
          }
        }
        // Keep the amount unbroken, but let the note wrap after it (IKEA).
        const parent = el.parentElement;
        if (parent?.childElementCount === 1 && parent.textContent.trim() === el.textContent.trim() &&
            getComputedStyle(el).whiteSpace === 'nowrap' &&
            getComputedStyle(parent).display === 'inline' && getComputedStyle(parent).whiteSpace === 'normal') el = parent;
        found.set(el, price);
      }
      return;
    }
  }

  function round(price, amount) {
    const number = price.text.match(/\d+(?:[.,'\s]\d+)*/)[0];
    const whole = number.replace(/[.,]\d{1,2}$/, '');
    const separator = whole.match(/\D/)?.[0] || (price.currency === 'INR' && whole.length === 3 ? ',' : '');
    const indian = /,\d{2},/.test(whole) || (price.currency === 'INR' && !/,\d{3},/.test(whole));
    // Group the rounded integer without initializing a locale formatter on page load.
    let formatted = String(amount);
    for (let i = formatted.length - 3; separator && i > 0; i -= indian ? 2 : 3) {
      formatted = formatted.slice(0, i) + separator + formatted.slice(i);
    }
    const replacement = formatted + number.slice(whole.length).replace(/\d/g, '0');
    // Distribute from the right so split symbols, thousands and cents stay in place.
    const digits = price.nodes.filter(node => /\d/.test(node.data));
    let rest = replacement;
    for (const node of digits.reverse()) {
      const old = original(node);
      // On a line with a monthly alternative the full price is the last number.
      const value = old.replace(/\d(?:[\d.,'\s]*\d)?(?!.*\d)/s, part => {
        const size = node === digits.at(-1) ? rest.length : part.length;
        const result = rest.slice(-size);
        rest = rest.slice(0, -size);
        if (/[.,]$/.test(rest)) rest = rest.slice(0, -1);
        return result;
      });
      if (value !== old) {
        edits.set(node, { old, value });
        if (node.data !== value) node.data = value;
      }
    }
    return digits;
  }

  function restoreText(el) {
    for (const node of badges.get(el) || []) {
      const old = original(node);
      if (node.data !== old) node.data = old;
      edits.delete(node);
    }
  }

  function restore(el) {
    restoreText(el);
    for (const attr of ['data-affordable', 'data-affordable-tier', 'data-affordable-over', 'data-affordable-tight']) el.removeAttribute(attr);
    info.delete(el);
    badges.delete(el);
  }

  function annotate(el, price) {
    const amount = settings.strictPriceMode && !price.upper && !exact.test(location.href) ? Affordable.roundUpPrice(price.amount) : price.amount;
    const value = Affordable.convert(amount, price.currency, settings.currency, rates);
    const upper = price.upper ? Affordable.convert(price.upper, price.currency, settings.currency, rates) : null;
    if (value === null) return restore(el);
    const time = Affordable.earnTime(value, settings);
    const strict = amount !== price.amount;
    if (!strict || badges.get(el)?.some(node => !price.nodes.includes(node))) restoreText(el);
    badges.set(el, strict ? round(price, amount) : []);
    const over = settings.budget && value > settings.budget ? value - settings.budget : null;
    info.set(el, { amount: value, upper, currency: settings.currency || price.currency,
      original: strict ? price.text : null, time, over, settings });
    const label = (upper ? 'from ' : '') + (settings.percentageMode ? time.percent : time.label);
    if (el.dataset.affordable !== label) el.dataset.affordable = label;
    if (!settings.colourCodePrices) el.removeAttribute('data-affordable-tier');
    else if (el.dataset.affordableTier !== String(time.tier)) el.dataset.affordableTier = time.tier;
    el.toggleAttribute('data-affordable-over', over !== null);
    const root = el.getRootNode();
    if (root.host && !shadows.has(root)) {
      shadows.add(root);
      css ??= chrome.runtime.sendMessage('badgeCSS').then(text => new CSSStyleSheet().replace(
        text.replaceAll('[data-affordable-hover]', ':host-context([data-affordable-hover])')
      ));
      css.then(sheet => { if (shadows.has(root) && !root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets.push(sheet); });
    }
  }

  function scan(root, found, stale) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    do {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) findPrice(node, found);
      if (badges.has(node)) stale.add(node);
      if (node.shadowRoot) {
        observe(node.shadowRoot);
        scan(node.shadowRoot, found, stale);
      }
    } while (walker.nextNode());
  }

  function flush() {
    frame = null;
    currency = site.countries?.[location.pathname.split(/[/-]/)[1]] || site.currencies[domain];
    const found = new Map();
    const stale = new Set();
    if (active) {
      // A carousel may change its transform every frame. Only revisit its
      // contents if a previously checked ancestor now hides or reveals them.
      for (const el of restyled) {
        if (el.isConnected && blocked.has(el) && blocked.get(el) !== isBlocked(el)) pending.add(el.closest('[data-affordable]') || el);
      }
      for (const root of pending) {
        if (!root.isConnected) continue;
        let p = root.parentNode;
        while (p && !pending.has(p)) p = p.parentNode;
        if (!p) scan(root, found, stale);
      }
    }
    restyled.clear();
    checked.clear();
    pending.clear();
    if (!active || removed) {
      for (const el of badges.keys()) if (!active || !el.isConnected) stale.add(el);
      removed = false;
    }
    for (const el of stale) if (!found.has(el)) restore(el);
    // Measure in the new mode: hover-only can restore the shop's own clipping.
    document.documentElement?.toggleAttribute('data-affordable-hover', !!active && settings.hoverMode);
    const boxes = measure(found);
    for (const [el, price] of found) annotate(el, price);
    fit(found, boxes);
    for (const root of shadows) {
      if (!active || !root.host.isConnected) {
        shadows.delete(root);
        css.then(sheet => { root.adoptedStyleSheets = root.adoptedStyleSheets.filter(s => s !== sheet); });
      }
    }
    // Only synchronous edits made above are queued here. Never consume the
    // shop's next microtask (including React's own reconciliation).
    observer.takeRecords();
  }

  // Compare the whole batch with and without in-flow notes. A shrink-to-fit
  // wrapper may grow freely; grid columns and scrollable bounds may not.
  function measure(prices) {
    const boxes = new Map();
    for (const el of prices.keys()) {
      for (let p = el; p; p = p.parentElement) {
        if (boxes.has(p)) {
          boxes.get(p).shared = true;
          break;
        }
        const style = getComputedStyle(p);
        boxes.set(p, { width: p.clientWidth, scroll: p.scrollWidth, excess: p.scrollHeight - p.clientHeight,
          flex: style.display.endsWith('flex'), clips: style.overflowX !== 'visible',
          columns: style.display.endsWith('grid') ? style.gridTemplateColumns : null });
      }
    }
    return boxes;
  }

  function fit(prices, boxes) {
    const tight = [];
    for (const el of prices.keys()) el.removeAttribute('data-affordable-tight');
    for (const [p, box] of boxes) {
      box.wider = p.clientWidth > box.width + 1;
      // A shrink-to-fit grid can grow along with its price. Its ancestors
      // still catch overflow if the expanded grid runs out of room.
      box.gridChanged = box.columns && !box.wider && box.columns !== getComputedStyle(p).gridTemplateColumns;
      box.overflow = p.scrollWidth > Math.max(p.clientWidth, box.scroll) + 1;
      // A second line can lengthen the page or a zero-height flow wrapper.
      // Only a local box can cut it off or let it overlap the next row.
      box.tooTall = p !== document.body && p !== document.documentElement &&
        p.clientHeight > 0 && p.scrollHeight - p.clientHeight > box.excess + 3;
    }
    for (const el of prices.keys()) {
      if (!badges.has(el)) continue;
      let shared = false;
      for (let p = el; p; p = p.parentElement) {
        const box = boxes.get(p);
        shared ||= box.shared;
        const parent = boxes.get(p.parentElement);
        const widerCard = box.wider && (parent?.gridChanged || (parent?.flex && parent.shared && p !== el));
        if (!widerCard && !box.overflow && !box.tooTall) continue;
        // A note can push the discount outside a clipped row even if the
        // price itself fits. Above a shared row another price may be at fault.
        const price = el.getBoundingClientRect();
        const bounds = p.getBoundingClientRect();
        if ((widerCard && price.right > bounds.left + box.width + 1) ||
            (box.overflow && (p === el || (box.clips && !shared) || price.right > bounds.right + 1 || price.left < bounds.left - 1)) ||
            (box.tooTall && (p === el || price.bottom > bounds.bottom + 3))) {
          tight.push(el);
          break;
        }
      }
    }
    for (const el of tight) el.setAttribute('data-affordable-tight', '');
  }

  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(() => {
      if (!active) return;
      for (const el of badges.keys()) el.setAttribute('data-affordable-tight', '');
      fit(badges, measure(badges));
    }, 150);
  });

  function queue(root) {
    // Only the shop's body is in scope. The hover card lives beside it.
    if (root === document) root = document.body;
    if (!root || (root.getRootNode() === document && !document.body?.contains(root))) return;
    pending.add(root);
    frame ??= requestAnimationFrame(flush);
  }

  const observer = new MutationObserver(records => {
    if (pending.has(document.body)) {
      removed = true;
      return;
    }
    for (const record of records) {
      const { target, type } = record;
      if (type === 'attributes') {
        if (blocked.has(target)) {
          restyled.add(target);
          // For style-only changes let Chrome finish this frame's style pass
          // before asking for computed values on a moving carousel.
          frame ??= requestAnimationFrame(() => pending.size ? flush() : setTimeout(flush, 0));
        }
        continue;
      }
      const { addedNodes, removedNodes } = record;
      const el = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
      if (!el || el.matches?.('script,style')) continue;
      if (el === document.documentElement || el === document) {
        if ([...addedNodes, ...removedNodes].some(node => node.nodeName === 'BODY')) {
          removed = true;
          queue(document);
        }
        continue;
      }
      if (el.getRootNode() === document && !document.body?.contains(el)) continue;
      if (removedNodes.length) removed = true;
      const price = el.closest?.('[data-affordable]');
      if (price) queue(price);
      else if (type !== 'childList' || (el !== document.body && el.childElementCount < 8 && el.textContent?.length < 120)) queue(el);
      else {
        for (const node of addedNodes) queue(node);
        frame ??= requestAnimationFrame(flush);
      }
    }
  });

  function observe(root) {
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: ['hidden', 'class', 'style'] });
    root.addEventListener('transitionend', checkReveal, true);
    root.addEventListener('animationend', checkReveal, true);
  }

  // A fade can start at opacity zero. Recheck only previously blocked nodes;
  // flush scans their descendants only if the element has become visible.
  function checkReveal(event) {
    if (!active || !blocked.get(event.target) || event.pseudoElement) return;
    if (event.type === 'transitionend' && event.propertyName !== 'opacity') return;
    restyled.add(event.target);
    frame ??= requestAnimationFrame(flush);
  }

  function configure(next) {
    settings = next;
    active = settings.salary && !settings.disabled && !settings.disabledSites.includes(location.hostname) && !!Affordable.siteFor(location);
    observer.disconnect();
    if (active) observe(document);
    queue(document);
  }

  Promise.all([Affordable.loadSettings(), Affordable.loadRates()]).then(([initial, snapshot]) => {
    rates = snapshot;
    configure(initial);
    Affordable.onSettingsChange(configure);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.rates) return;
      rates = changes.rates.newValue?.rates || Affordable.FALLBACK_RATES;
      queue(document);
    });
    window.navigation?.addEventListener('currententrychange', () => site.path ? configure(settings) : queue(document));
  });
})();
