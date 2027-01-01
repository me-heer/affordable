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
});

test('listing fragments: split React text, unstruck MRP and secondary offer', async () => {
  await shop('myntra.com', `<div class="product-price"><span>
    <span class="product-discountedPrice"><!-- react-text: 399 -->Rs. <!-- /react-text --><!-- react-text: 400 -->613<!-- /react-text --></span>
    <span class="product-strike"><!-- react-text: 402 -->Rs. <!-- /react-text --><!-- react-text: 403 -->2499<!-- /react-text --></span>
    </span><span class="product-discountPercentage">(75% OFF)</span></div>`);
  assert.deepEqual(await prices(), [['Rs. 613', '4.9 hours']]);
  await shop('ajio.com', `<span class="price" aria-hidden="true"><strong>₹687</strong></span>
    <div class="offer-price"><span class="orginal-price">₹747</span><span> (8% off)</span></div>
    <div class="offer-div-new"><span>Offer Price:</span>&nbsp;<span><span>₹</span>481</span></div>`);
  assert.deepEqual(await prices(), [['₹687', '5.5 hours']]);
  await shop('olx.in', '<span data-aut-id="itemPrice">₹ 33,500</span><span data-aut-id="itemDate">Today</span>');
  assert.deepEqual(await prices(), [['₹ 33,500', '1 month 12 days']]);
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
    <div><b>₹1400</b><span>Payment plans available</span></div>`);
  assert.deepEqual(await prices(), [['₹834.00', '6.7 hours'], ['₹1400', '1.4 days']]);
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
  assert.deepEqual(await prices(), [['£299.00 – £399.00', 'from 1 month 8 days']]);
  assert.equal(await page.$eval('span', el => Affordable.priceInfo(el).upper), 39900);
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
