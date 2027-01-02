const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, globSync } = require('node:fs');
const { homedir } = require('node:os');
const puppeteer = require('puppeteer-core');
const { createFakeChrome } = require('../test-utils/fake-chrome');
const manifest = require('../src/manifest.json');
require('../src/sites');

const [content] = manifest.content_scripts;
const engine = content.js.slice(0, content.js.indexOf('content.js') + 1);
const js = engine.map(file => readFileSync(`src/${file}`, 'utf8')).join('\n');
const css = readFileSync('src/content.css', 'utf8');
let browser, page;

before(async () => {
  const executablePath = process.env.CHROME_PATH || globSync(`${homedir()}/.agent-browser/browsers/chrome-*/chrome`)[0];
  browser = await puppeteer.launch({ ...(executablePath ? { executablePath } : { channel: 'chrome' }), args: ['--no-sandbox'] });
  page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', req => req.respond({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.evaluateOnNewDocument(`
    function clone(value) { return structuredClone(value); }
    const mock = (${createFakeChrome})();
    chrome.storage = mock.chrome.storage;
    chrome.runtime = { sendMessage: async () => ${JSON.stringify(css)} };
    ${js}
  `);
});
after(() => browser?.close());

async function settings(patch) {
  await page.evaluate(input => Affordable.saveSettings(input), patch);
  await settle();
}

async function settle() {
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}

async function shop(host, html) {
  await page.goto(`https://www.${host}/`);
  await page.addStyleTag({ content: css });
  await page.evaluate(markup => { document.body.innerHTML = markup; }, html);
  await settle();
  assert.deepEqual(await prices(), []);
  await settings({ salary: 22000, workDays: 22, strictPriceMode: false });
}

function prices() {
  return page.$$eval('[data-affordable]', elements => elements.map(el => [el.textContent.trim(), el.dataset.affordable]));
}

test('only shop domains receive the engine', () => {
  assert.deepEqual(content.matches, Affordable.SITES.flatMap(s => s.match));
  assert.equal(Affordable.siteFor('notamazon.com'), null);
  assert.equal(Affordable.siteFor('amazon.in.example.org'), null);
  assert.equal(Affordable.siteFor('www.amazon.com.au').currencies['amazon.com.au'], 'AUD');
  assert.equal(Affordable.siteFor('appleid.apple.com'), null);
  assert.equal(Affordable.siteFor('store.www.apple.com'), null);
  assert.deepEqual(Affordable.siteFor('www.apple.com').match, ['https://www.apple.com/*']);
  assert.equal(Affordable.siteFor('samsung.com').name, 'Samsung');
  assert.equal(Affordable.siteFor(new URL('https://www.samsung.com/in/phones')).name, 'Samsung');
  assert.equal(Affordable.siteFor(new URL('https://www.samsung.com/us/?next=/in/')), null);
});

test('tight prices: ellipsis, expanding grid track and a roomy control', async () => {
  await shop('olx.in', `<div style="width:90px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">₹ 1,65,000</div>
    <section style="display:grid;grid-template-columns:max-content"><div><span>₹999</span></div></section>
    <div style="display:flex;width:626px"><section style="display:grid;grid-template-columns:auto auto"><div><span>₹1,199</span></div><s>₹4,990</s></section></div>
    <div id="clipped" style="display:flex;width:200px;overflow:hidden;white-space:nowrap"><section style="display:grid;grid-template-columns:auto auto"><span>₹1,199</span><s>₹4,990</s></section><span>60% off</span></div>
    <div style="width:320px"><div style="width:fit-content"><span>₹650</span></div></div>
    <div style="width:190px;white-space:nowrap;overflow:hidden"><span>₹300</span> <span>₹500</span></div>
    <div style="width:100px;height:20px;overflow:hidden"><span>₹400</span></div>
    <p>₹800</p>
    <div style="height:0"><div style="width:100px"><span> <span style="white-space:nowrap">₹350</span></span></div></div>`);
  assert.deepEqual(await page.$$eval('[data-affordable-tight]', els => els.map(el => el.textContent)), ['₹ 1,65,000', '₹999', '₹1,199', '₹500', '₹400']);
  assert.equal(await page.$eval('#clipped', row => row.lastElementChild.getBoundingClientRect().right <= row.getBoundingClientRect().right), true);
  assert.equal(await page.$eval('div > section span', el => el.dataset.affordable), '1.2 days');
  await settings({ disabled: true });
  assert.equal(await page.$('[data-affordable-tight]'), null);
});

test('Myntra cards keep the full discount and time inside the clipped details', async () => {
  await shop('myntra.com', `<div style="width:190px;overflow:hidden;font:14px/15px Arial">
    <div class="product-price" style="white-space:nowrap"><span><span class="product-discountedPrice">Rs. 880</span><span class="product-strike" style="font-size:12px">Rs. 2199</span></span><span class="product-discountPercentage" style="font-size:12px">(60% OFF)</span></div>
  </div><div style="width:145px;overflow:hidden;font:14px/15px Arial">
    <div class="product-item-pricing" style="white-space:nowrap;overflow:hidden"><span class="product-item-selling-price">Rs. 880</span><s>Rs. 2199</s><span>(60% OFF)</span></div>
  </div>`);
  assert.deepEqual(await prices(), [['Rs. 880', '7 hours'], ['Rs. 880', '7 hours']]);
  assert.equal(await page.$$eval('.product-price, .product-item-pricing', rows => rows.every(row => {
    const card = row.parentElement.getBoundingClientRect();
    const discount = row.lastElementChild.getBoundingClientRect();
    const note = getComputedStyle(row.querySelector('[data-affordable]'), '::after');
    return discount.right <= card.right && note.content.includes('7 hours') &&
      card.bottom - discount.bottom >= parseFloat(note.height);
  })), true);
});

test('resizing restores full notes and collapses them again when necessary', async () => {
  await shop('olx.in', '<div style="width:20vw;white-space:nowrap;overflow:hidden">₹750</div>');
  const original = page.viewport();
  for (const width of [360, original.width]) {
    await page.setViewport({ ...original, width });
    await page.waitForFunction(tight => document.querySelector('div').hasAttribute('data-affordable-tight') === tight,
      { timeout: 2000 }, width === 360);
  }
});

test('a delayed fade reveals the selling price beside a bare list price', async () => {
  await shop('flipkart.com', `<style>section{opacity:0;transition:opacity 40ms 70ms}section.ready{opacity:1}</style>
    <section><div>77%</div><div style="text-decoration-line:line-through">2,999</div><div>₹699</div></section>`);
  assert.deepEqual(await prices(), []);
  await page.$eval('section', el => { el.className = 'ready'; });
  await page.waitForSelector('[data-affordable]', { timeout: 1500 });
  assert.deepEqual(await prices(), [['₹699', '5.6 hours']]);
});

test('Takealot recommendation prices appear after a CSS animation', async () => {
  await shop('takealot.com', `<style>
    @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
    .recommendation-swiper { animation: fadeIn 50ms 100ms both paused }
    </style><section class="recommendation-swiper"><span class="currency">R 250</span></section>`);
  assert.deepEqual(await prices(), []);
  await page.$eval('section', el => el.getAnimations()[0].play());
  await page.waitForSelector('[data-affordable]', { timeout: 1500 });
  assert.deepEqual(await prices(), [['R 250', '2 hours']]);
});

test('Vijay Sales hidden MRP labels do not exclude the selling price', async () => {
  await shop('vijaysales.com', `<style>.d-none { display: none }</style>
    <div><span class="product__mrp--price d-none">MRP</span><p class="product__price--price">₹13,990</p></div>
    <div><span class="product__mrp--price">MRP</span><p>₹14,900</p></div>`);
  assert.deepEqual(await prices(), [['₹13,990', '14 days']]);
});

test('Flipkart similar products put a percentage before the whole price row', async () => {
  await shop('flipkart.com', `<div>73% OFF</div><div style="display:flex">
    <div style="text-decoration-line:line-through">₹2,999</div><div>₹799</div>
    </div><div>₹759 with Bank offer</div>`);
  assert.deepEqual(await prices(), [['₹799', '6.4 hours']]);
});

test('Amazon colour choices contain selling prices, unlike price filters', async () => {
  await shop('amazon.in', `<ul role="radiogroup" class="dimension-values-list"><li>
    <span class="aok-offscreen">₹599.00 with 77 percent savings</span>
    <span class="a-price a-text-price apex-pricetopay-value"><span aria-hidden="true">₹599.00</span></span>
    <span class="a-price a-text-price apex-basisprice-value"><span>₹2,599.00</span></span>
    </li></ul><div role="radiogroup"><span>₹100</span></div>`);
  assert.deepEqual(await prices(), [['₹599.00', '4.8 hours']]);
});

test('country paths disambiguate local symbols without overriding explicit currencies', async () => {
  for (const [host, path, text, currency] of [
    ['apple.com', 'ca', '$150', 'CAD'], ['ikea.com', 'au/en', '$100', 'AUD'],
    ['ikea.com', 'se/sv', '199 kr', 'SEK'], ['ikea.com', 'no/no', '199 kr', 'NOK'],
    ['amazon.com', 'dp', '<span>INR</span><span>10,323.</span><span>42</span>', 'INR'],
    ['aliexpress.com', 'item', 'AU$120', 'AUD'], ['asos.com', 'us', 'USD $90', 'USD'],
    ['lenskart.com', 'sg', 'S$50', 'SGD'],
  ]) {
    await shop(host, `<b>${text}</b>`);
    await page.evaluate(path => history.pushState({}, '', '/' + path + '/'), path);
    await settle();
    assert.equal(await page.$eval('b', el => Affordable.priceInfo(el)?.currency), currency, host);
  }
});

test('selling prices in the new shops exclude old prices, units and discounts', async () => {
  for (const [host, html, amount] of [
    ['snapdeal.com', '<div><span class="strike">Rs. 999</span><span>Rs. 359</span></div><div><span class="from-price-text">Rs. 115</span><span class="to-price-text">Rs. 2289</span></div>', 359],
    ['shoppersstop.com', '<div><div>₹3149</div><s>₹4499</s><p>30% Off</p></div><div><span>Get it at</span><span>₹2949</span><span>with coupon</span></div>', 3149],
    ['healthkart.com', '<span>₹3,649</span><div><span> <!-- -->₹3,540</span><span>for Premium Member</span></div>', 3649],
    ['bluestone.com', '<div role="radiogroup" aria-label="Gold purity and price"><div role="radio" aria-checked="true"><span>18kt</span><span>₹57,906</span></div></div><button aria-expanded="true">Price Breakup</button><div><div>Gold <span>₹29,482</span></div><div>GST <span>₹1,687</span></div></div>', 57906],
    ['croma.com', '<span class="new-price">₹4,490.00</span><span class="old-price">₹5,990</span><span>(Save ₹1,500, 25.04% off)</span>', 4490],
    ['bigbasket.com', '<span>₹<!-- -->18.00</span><s>₹20</s><span>₹9/kg</span>', 18],
    ['nike.in', '<div><input type="range"></div><div><div>₹<!-- -->1,048</div><div>₹20,000 +</div></div><h3><span>₹</span>12,236</h3><h3 style="text-decoration:line-through"><span>₹</span>15,295</h3>', 12236],
    ['nike.com', '<div>$105</div>', 105],
    ['zalando.co.uk', '<p><span>10% off</span></p><p><span>£94.00</span><s> £104.99</s><span>VAT included</span></p>', 94],
    ['noon.com', `<div><span>\ue001</span><strong>139</strong></div><div data-qa="div-price-was"><span>\ue001</span> <span>199.00</span></div>
      <span class="_oldPrice_1kjts_98">\ue001 200</span><div class="_planPrice_1mtah_113">\ue001 15.00</div>`, 139],
  ]) {
    await shop(host, html);
    assert.deepEqual(await page.$$eval('[data-affordable]', els => els.map(el => Affordable.priceInfo(el).amount)), [amount], host);
  }
});

test('Noon keeps its own currency glyph but gives the card a readable original price', async () => {
  await shop('noon.com', `<div data-qa="plp-product-box-price" style="display:flex;overflow:hidden;width:128px;white-space:nowrap">
    <div><span>\ue001</span><strong>149</strong></div><div><s>199</s> 25% OFF</div>
  </div><div>Over-ear</div>`);
  await settings({ strictPriceMode: true });
  assert.deepEqual(await page.$eval('[data-affordable]', el => [el.textContent, Affordable.priceInfo(el).original]), ['\ue001150', 'AED 149']);
  assert.equal(await page.$eval('[data-qa]', row => {
    const discount = row.lastElementChild.getBoundingClientRect();
    const note = getComputedStyle(row.firstElementChild, '::after');
    return discount.right <= row.getBoundingClientRect().right && note.content.includes(row.firstElementChild.dataset.affordable) &&
      row.nextElementSibling.getBoundingClientRect().top - discount.bottom >= parseFloat(note.height);
  }), true);
});

test('listing fragments: split React text, unstruck MRP and secondary offer', async () => {
  await shop('indiamart.com', '<p><span><b>₹ 5,000</b></span><span> / <!-- -->Piece</span></p><p>₹50 / kg</p><p><b>₹1,250</b> / Unit</p><p>₹300 / month</p>');
  assert.deepEqual(await prices(), [['₹ 5,000 / Piece', '5 days'], ['₹50 / kg', '24 min'], ['₹1,250 / Unit', '1.3 days']]);
  await shop('myntra.com', `<div class="product-price"><span>
    <span class="product-discountedPrice"><!-- react-text: 399 -->Rs. <!-- /react-text --><!-- react-text: 400 -->613<!-- /react-text --></span>
    <span class="product-strike"><!-- react-text: 402 -->Rs. <!-- /react-text --><!-- react-text: 403 -->2499<!-- /react-text --></span>
    </span><span class="product-discountPercentage">(75% OFF)</span></div>
    <div><b>Best Price</b> <span>Rs. 430</span></div>`);
  assert.deepEqual(await prices(), [['Rs. 613', '4.9 hours']]);
  await shop('ajio.com', `<span class="price" aria-hidden="true"><strong>₹687</strong></span>
    <div class="offer-price"><span class="orginal-price">₹747</span><span> (8% off)</span></div>
    <div class="offer-div-new"><span>Offer Price:</span>&nbsp;<span><span>₹</span>481</span></div>`);
  assert.deepEqual(await prices(), [['₹687', '5.5 hours']]);
  await shop('olx.in', '<span data-aut-id="itemPrice">₹ 33,500</span><span data-aut-id="itemDate">Today</span>');
  assert.deepEqual(await prices(), [['₹ 33,500', '1.5 months']]);
});

test('ignore accessibility twins, ranges, filters, list prices, savings and terms', async () => {
  await shop('amazon.in', `<span class="a-price"><span class="a-offscreen">₹834.00</span><span aria-hidden="true"><span>₹</span><span>834<span>.</span></span><span class="a-price-fraction">00</span></span></span>
    <div data-a-strike="true"><span>₹1,199</span></div><del>₹1999</del>
    <div style="text-decoration:line-through"><span>₹2000</span></div>
    <span style="position:absolute;clip-path:inset(50%)">$190.79</span><span hidden>₹499</span>
    <div>List price: <b>₹299</b></div><div>Was <span>$50</span></div>
    <div><span>MRP</span> <!-- --> <span>₹6,499</span></div>
    <div><b>₹1,057</b><span>/</span><span>mo</span></div>
    <div><span>R 999</span><span>List price is 999 rand</span></div>
    <div>₹501-₹1,000</div><div>₹20,000 - 39,999</div><div>$25 - $49.99</div>
    <select><option>₹10000</option></select><div role="slider">₹490</div>
    <div>4 × <span>$47.7</span> with no interest</div><div>Save <b>$113.73</b></div>
    <div>Price dropped by <span>₹126</span></div><div>Upto <b>₹9,800</b> Off on Exchange</div>
    <div>Free delivery over <b>₹500</b></div><div><span>₹100</span>/kg</div>
    <label>Min<span><span>₹5,051</span><input type="number"></span></label>
    <div><p><span>₹ </span><span>502</span></p><p>OFF</p></div>
    <div><b>₹120</b> off MRP</div><div><b>₹250</b> off with a coupon</div>
    <div><p>₹799</p><p>Off White Solid Kurta</p></div>
    <button>Get It For <b>₹1,499</b></button><div><b>₹1,699</b> with coupon</div>
    <div><span>₹7,802</span><span>with all applicable <button>Offers</button></span></div>
    <div><b>₹999</b><span>with</span><img alt="Gold"></div><div>Effective Price <b>₹899</b></div>
    <div><span>Effective Price:</span><b>₹7,101.00</b></div>
    <div><div>Get for</div><div><b>₹239</b></div></div><div>on orders above ₹1200</div>
    <div><span>MRP(Inclusive All Taxes)</span><span>₹4,990</span></div>
    <div>Cart total: <span>₹3,700</span></div><div>Subtotal <b>₹900</b></div>
    <div>Grand total: <span>₹5,100</span></div><div>Total amount <b>₹1,800</b></div>
    <div><div>Colgate Total</div><div><span>₹99</span></div></div>
    <div><b>₹1400</b><span>Payment plans available</span></div>`);
  assert.deepEqual(await prices(), [['₹834.00', '6.7 hours'], ['₹799', '6.4 hours'], ['₹99', '48 min'], ['₹1400', '1.4 days']]);
});

test('strict rounding changes only the selling amount in a mixed price row', async () => {
  const original = `<div><span class="visually-hidden">Regular price</span><del>₹3,299</del><span class="visually-hidden">Sale price</span>₹799 <span>76% off</span></div>
    <p>₹47,999 <del>₹81,999</del><span>39<!-- -->% OFF</span></p>
    <strong>From ₹ 8642.27/mo. or ₹179999.00</strong><p>From ₹ 8642.27/mo.</p>`;
  await shop('libas.in', original);
  assert.deepEqual(await page.$$eval('[data-affordable]', els => els.map(el => Affordable.priceInfo(el).amount)), [799, 47999, 179999]);
  await settings({ strictPriceMode: true });
  assert.deepEqual(await page.$$eval('[data-affordable]', els => els.map(el => el.textContent)), [
    'Regular price₹3,299Sale price₹800 76% off', '₹48,000 ₹81,99939% OFF', 'From ₹ 8642.27/mo. or ₹180000.00',
  ]);
  await settings({ disabled: true });
  assert.equal(await page.evaluate(() => document.body.innerHTML), original);
});

test('Walmart cents are decimals even without punctuation', async () => {
  await shop('walmart.com', '<span class="flex"><span>Now</span><span>$</span><span data-testid="ugpp-reduced-price-display">20</span><span>59</span></span>');
  await settings({ salary: 176 });
  assert.deepEqual(await prices(), [['Now$2059', '2.6 days']]);
  assert.equal(await page.$eval('.flex', el => Affordable.priceInfo(el).amount), 20.59);
  await shop('bestbuy.com', '<div><span class="sr-only">$199.99</span><span>$</span><span>199</span><span>99</span></div>');
  await settings({ strictPriceMode: true });
  assert.deepEqual(await page.$$eval('span', spans => spans.map(el => el.textContent)), ['$199.99', '$', '200', '00']);
  await settings({ disabled: true });
  assert.deepEqual(await page.$$eval('span', spans => spans.map(el => el.textContent)), ['$199.99', '$', '199', '99']);
});

test('accept icon prices and product ranges only with corroborating markup', async () => {
  await shop('firstcry.com', '<label content="INR"></label><span data-price="164.68">164<sup>68</sup></span><i>164.68</i>');
  assert.deepEqual(await prices(), [['16468', '1.3 hours']]);
  await shop('johnlewis.com', '<span data-testid="product-card-price-now">£299.00 – £399.00</span><aside>£20 – £40</aside>');
  await page.evaluate(() => chrome.storage.local.set({ rates: { rates: { GBP: 1, INR: 100 } } }));
  await settings({ currency: 'INR' });
  assert.deepEqual(await prices(), [['£299.00 – £399.00', 'from 1.4 months']]);
  assert.equal(await page.$eval('span', el => Affordable.priceInfo(el).upper), 39900);
  await shop('ebay.com', `<span class="s-item__price"><b>$10.00</b> to <b>$20.00</b></span>
    <span class="itemtile-price-strikethrough">$40.00</span>
    <aside><span class="price">$10 to $20</span></aside><div class="price-filter"><b>$20</b> to <b>$35</b></div>`);
  assert.deepEqual(await prices(), [['$10.00 to $20.00', 'from 5 min']]);
  await shop('aliexpress.com', '<a href="/item/product"><span>$100 – $200</span></a>');
  assert.deepEqual(await prices(), [['$100 – $200', 'from 48 min']]);
});

test('strict rounding, route changes and settings are reversible on the original nodes', async () => {
  await shop('flipkart.com', '<b title="Shop title">₹999</b><div>₹2,25,900</div>');
  await settings({ strictPriceMode: true, budget: 900, hoverMode: true });
  assert.deepEqual(await page.evaluate(() => {
    const el = document.querySelector('b');
    window.source = el.firstChild;
    return [el.textContent, el.dataset.affordableTier, el.hasAttribute('data-affordable-over'),
      document.documentElement.hasAttribute('data-affordable-hover'), el.title, document.querySelector('div').textContent];
  }), ['₹1,000', '0', true, true, 'Shop title', '₹2,26,000']);
  assert.deepEqual(await page.$eval('b', el => {
    const { original, amount, over, time, currency } = Affordable.priceInfo(el);
    return [original, amount, over, time.label, currency];
  }), ['₹999', 1000, 100, '1 day', 'INR']);
  for (const url of ['/cart', '/checkout', '/payment', '/orders/123', '/product']) {
    await page.evaluate(path => history.pushState({}, '', path), url);
    await settle();
    assert.deepEqual((await prices())[0], [url === '/product' ? '₹1,000' : '₹999', '1 day']);
  }
  await settings({ percentageMode: true, colourCodePrices: false, hoverMode: false, budget: null });
  assert.equal(await page.$eval('b', el => el.dataset.affordable), '4.5%');
  assert.equal(await page.$('[data-affordable-tier],[data-affordable-hover],[data-affordable-over]'), null);
  await settings({ disabledSites: ['www.flipkart.com'] });
  assert.equal(await page.evaluate(() => document.body.innerHTML), '<b title="Shop title">₹999</b><div>₹2,25,900</div>');
  assert.equal(await page.evaluate(() => source === document.querySelector('b').firstChild), true);
  assert.equal(await page.$eval('b', el => Affordable.priceInfo(el)), null);
});

test('a card outside the body cannot trigger a badge, even on a settings change', async () => {
  await shop('amazon.com', '<b>$25</b>');
  await page.evaluate(() => {
    const el = document.querySelector('b');
    window.writes = 0;
    new MutationObserver(records => writes += records.length).observe(el, { attributeFilter: ['data-affordable'] });
    document.documentElement.appendChild(document.createElement('aside')).textContent = '$20';
    el.setAttribute('data-affordable-focus', '');
    return chrome.storage.local.set({ rates: { rates: { USD: 1, INR: 80 } } });
  });
  await settings({ currency: 'INR', budget: 1800 });
  assert.deepEqual(await page.$eval('b', el => {
    const { amount, currency, upper, original, over } = Affordable.priceInfo(el);
    return [amount, currency, upper, original, over, writes, Affordable.priceInfo(document.querySelector('aside'))];
  }), [2000, 'INR', null, null, 200, 1, null]);
  await settings({ budget: 1700 });
  assert.equal(await page.evaluate(() => writes), 1);
  assert.deepEqual(await prices(), [['$25', '2 days']]);
});

test('in-place updates, replacements, appended products and open shadow roots', async () => {
  await shop('meesho.com', '<div><b>₹999</b></div>');
  await settings({ strictPriceMode: true });
  await page.evaluate(() => { document.querySelector('b').firstChild.data = '₹1800'; });
  await settle();
  assert.deepEqual(await prices(), [['₹1800', '1.8 days']]);
  await page.evaluate(() => {
    document.querySelector('div').innerHTML = '<span>₹500</span>';
    document.body.insertAdjacentHTML('beforeend', '<div>₹250</div><aside></aside>');
    document.querySelector('aside').attachShadow({ mode: 'open' }).innerHTML = '<p>₹750</p>';
  });
  await settle();
  assert.deepEqual(await prices(), [['₹500', '4 hours'], ['₹250', '2 hours']]);
  const shadow = () => page.$eval('aside', el => el.shadowRoot.querySelector('p').dataset.affordable);
  assert.equal(await shadow(), '6 hours');
  await page.$eval('aside', el => { el.shadowRoot.querySelector('p').textContent = '₹375'; });
  await settle();
  assert.equal(await shadow(), '3 hours');
  await settings({ disabled: true });
  assert.deepEqual(await prices(), []);
  assert.equal(await shadow(), undefined);
});
