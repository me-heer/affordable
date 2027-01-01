globalThis.Affordable ??= {};
(() => {
  const hosts = new Map();
  const sites = [];
  function shop(name, region, currencies, skip, hints) {
    const match = Object.keys(currencies).map(host => `https://${hints?.exact ? '' : '*.'}${host}${hints?.path || '/'}*`);
    const site = { name, region, match, currencies, skip, ...hints };
    sites.push(site);
    for (const host of Object.keys(currencies)) hosts.set(host, site);
  }

  shop('Amazon', 'Worldwide', {
    'amazon.com': 'USD', 'amazon.ca': 'CAD', 'amazon.com.mx': 'MXN', 'amazon.com.br': 'BRL',
    'amazon.co.uk': 'GBP', 'amazon.ie': 'EUR', 'amazon.de': 'EUR', 'amazon.fr': 'EUR',
    'amazon.it': 'EUR', 'amazon.es': 'EUR', 'amazon.nl': 'EUR', 'amazon.com.be': 'EUR',
    'amazon.se': 'SEK', 'amazon.pl': 'PLN', 'amazon.com.tr': 'TRY', 'amazon.in': 'INR',
    'amazon.co.jp': 'JPY', 'amazon.sg': 'SGD', 'amazon.com.au': 'AUD', 'amazon.cn': 'CNY',
    'amazon.ae': 'AED', 'amazon.sa': 'SAR', 'amazon.eg': 'EGP', 'amazon.co.za': 'ZAR',
  }, '.a-offscreen, [data-a-strike="true"], .a-text-price:not(.apex-pricetopay-value)', {
    variantPrice: '.dimension-values-list .apex-pricetopay-value',
  });
  shop('Flipkart', 'India', { 'flipkart.com': 'INR' });
  shop('Myntra', 'India', { 'myntra.com': 'INR' }, '.product-strike');
  shop('Ajio', 'India', { 'ajio.com': 'INR' }, '.orginal-price, .offer-div-new');
  shop('eBay', 'Worldwide', {
    'ebay.com': 'USD', 'ebay.co.uk': 'GBP', 'ebay.ca': 'CAD', 'ebay.com.au': 'AUD',
    'ebay.de': 'EUR', 'ebay.fr': 'EUR', 'ebay.es': 'EUR', 'ebay.it': 'EUR', 'ebay.ie': 'EUR',
    'ebay.at': 'EUR', 'ebay.be': 'EUR', 'ebay.nl': 'EUR', 'ebay.ch': 'CHF', 'ebay.pl': 'PLN',
    'ebay.com.sg': 'SGD', 'ebay.com.hk': 'HKD', 'ebay.com.my': 'MYR', 'ebay.ph': 'PHP',
  }, '.itemtile-price-strikethrough');
  shop('OLX', 'India', { 'olx.in': 'INR' });
  shop('Meesho', 'India', { 'meesho.com': 'INR' });
  shop('Takealot', 'South Africa', { 'takealot.com': 'ZAR' });
  shop('Walmart', 'US', { 'walmart.com': 'USD' });
  shop('Best Buy', 'US', { 'bestbuy.com': 'USD' });
  shop('AliExpress', 'Worldwide', { 'aliexpress.com': 'USD', 'aliexpress.us': 'USD' });
  const countries = {
    au: 'AUD', ca: 'CAD', dk: 'DKK', hk: 'HKD', is: 'ISK', mx: 'MXN', no: 'NOK',
    nz: 'NZD', se: 'SEK', sg: 'SGD', tw: 'TWD', cl: 'CLP', co: 'COP', cn: 'CNY',
  };
  shop('IKEA', 'Worldwide', { 'ikea.com': 'USD' }, null, { countries });
  shop('Nykaa', 'India', { 'nykaa.com': 'INR' });
  shop('Tata CLiQ', 'India', { 'tatacliq.com': 'INR' }, '.ProductDescriptionPage__offerprice');
  shop('FirstCry', 'India', { 'firstcry.com': 'INR' }, '.r2_btm', { bare: 'label[content=INR] + [data-price]' });
  shop('Pepperfry', 'India', { 'pepperfry.com': 'INR' });
  shop('Decathlon', 'India', { 'decathlon.in': 'INR' });
  shop('Lenskart', 'Worldwide', { 'lenskart.com': 'INR' });
  shop('ASOS', 'Worldwide', { 'asos.com': 'GBP' });
  shop('Apple', 'Worldwide', { 'www.apple.com': 'USD' }, 'as-footnote, [data-autom=monthlyPrice]', { exact: true, countries });
  shop('Purplle', 'India', { 'purplle.com': 'INR' });
  shop('Vijay Sales', 'India', { 'vijaysales.com': 'INR' });
  shop('John Lewis', 'UK', { 'johnlewis.com': 'GBP' });
  shop('Croma', 'India', { 'croma.com': 'INR' }, '.old-price');
  shop('BigBasket', 'India', { 'bigbasket.com': 'INR' });
  shop('Nike', 'Worldwide', { 'nike.com': 'USD', 'nike.in': 'INR' }, 'div:has(> input[type=range]) + div', { countries });
  shop('Zalando', 'UK', { 'zalando.co.uk': 'GBP' });
  shop('Noon', 'Middle East', { 'noon.com': 'AED' }, '.strikeThrough, [data-qa=div-price-was], [class*="_oldPrice_"], [class*="_planPrice_"]', {
    countries: { uae: 'AED', saudi: 'SAR', egypt: 'EGP' }, glyph: '\ue001',
  });

  shop('Shopsy', 'India', { 'shopsy.in': 'INR' });
  shop('DMart', 'India', { 'dmart.in': 'INR' });
  shop('Reliance Digital', 'India', { 'reliancedigital.in': 'INR' }, '.range-text');
  shop('PharmEasy', 'India', { 'pharmeasy.in': 'INR' });
  shop('Tata 1mg', 'India', { '1mg.com': 'INR' });
  shop('Apollo Pharmacy', 'India', { 'apollopharmacy.in': 'INR' });
  shop('Netmeds', 'India', { 'netmeds.com': 'INR' });
  shop('BlueStone', 'India', { 'bluestone.com': 'INR' }, null, {
    variantPrice: '[role=radiogroup][aria-label="Gold purity and price"] [role=radio]',
    breakdown: 'Price Breakup',
  });
  shop('GIVA', 'India', { 'giva.co': 'INR' });
  shop('Zara', 'India', { 'zara.com': 'INR' }, null, { path: '/in/' });
  shop('Bewakoof', 'India', { 'bewakoof.com': 'INR' });
  shop('The Souled Store', 'India', { 'thesouledstore.com': 'INR' });
  shop('Westside', 'India', { 'westside.com': 'INR' });
  shop('Puma', 'India', { 'in.puma.com': 'INR' }, null, { exact: true, path: '/in/' });
  shop('Urban Ladder', 'India', { 'urbanladder.com': 'INR' });
  shop('boAt', 'India', { 'boat-lifestyle.com': 'INR' });
  shop('Mamaearth', 'India', { 'mamaearth.in': 'INR' });
  shop('Cashify', 'India', { 'cashify.in': 'INR' });
  shop('OnePlus', 'India', { 'oneplus.in': 'INR' });
  shop('Xiaomi', 'India', { 'mi.com': 'INR' }, null, { path: '/in/' });
  shop('Pantaloons', 'India', { 'pantaloons.com': 'INR' });
  shop('Poorvika', 'India', { 'poorvika.com': 'INR' }, '[class*="filter_open_price"]');
  shop('RedTape', 'India', { 'redtape.com': 'INR' });
  shop('Licious', 'India', { 'licious.in': 'INR' });
  shop('Tira', 'India', { 'tirabeauty.com': 'INR' });
  shop('Wooden Street', 'India', { 'woodenstreet.com': 'INR' });
  shop('BIBA', 'India', { 'biba.in': 'INR' }, null, { soleMRP: '.sales:only-child' });
  shop('SUGAR', 'India', { 'sugarcosmetics.com': 'INR' });
  shop('The Sleep Company', 'India', { 'thesleepcompany.in': 'INR' });
  shop('Manyavar', 'India', { 'manyavar.com': 'INR' }, null, { path: '/en-in/' });
  shop('IndiaMART', 'India', { 'indiamart.com': 'INR' }, null, {
    unitSuffix: /\s*\/\s*(?!(?:mo|month|yr|year|week|day|emi)s?\b)[a-z]+(?:[ -][a-z]+){0,2}$/i,
  });
  shop('Samsung', 'India', { 'samsung.com': 'INR' }, null, { path: '/in/' });
  shop('Libas', 'India', { 'libas.in': 'INR' });
  shop('Snapdeal', 'India', { 'snapdeal.com': 'INR' }, '.strike, .from-price-text, .to-price-text');
  shop('CaratLane', 'India', { 'caratlane.com': 'INR' });
  shop('Lifestyle', 'India', { 'lifestylestores.com': 'INR' }, null, { path: '/in/' });
  shop('Shoppers Stop', 'India', { 'shoppersstop.com': 'INR' });
  shop('HealthKart', 'India', { 'healthkart.com': 'INR' });
  shop('Fabindia', 'India', { 'fabindia.com': 'INR' });
  shop('Noise', 'India', { 'gonoise.com': 'INR' });
  shop('Hopscotch', 'India', { 'hopscotch.in': 'INR' });
  shop('Snitch', 'India', { 'snitch.com': 'INR' });

  Affordable.SITES = sites;
  // Settings stores bare hostnames. The popup and content script also know
  // the current path, which matters on shops limited to one country.
  Affordable.siteFor = address => {
    const hostname = (address.hostname ?? address).toLowerCase();
    let host = hostname;
    while (host.includes('.')) {
      const site = hosts.get(host);
      if (site && (!site.exact || host === hostname)) {
        if (site.path && address.pathname && !address.pathname.startsWith(site.path)) return null;
        return site;
      }
      host = host.slice(host.indexOf('.') + 1);
    }
    return null;
  };
})();
