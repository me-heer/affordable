globalThis.Affordable ??= {};
(() => {
  const hosts = new Map();
  const sites = [];
  function shop(name, region, currencies, skip, hints) {
    const match = Object.keys(currencies).map(host => `https://*.${host}/*`);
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
  }, '.a-offscreen, [data-a-strike="true"], .a-text-price');
  shop('Flipkart', 'India', { 'flipkart.com': 'INR' });
  shop('Myntra', 'India', { 'myntra.com': 'INR' }, '.product-strike');
  shop('Ajio', 'India', { 'ajio.com': 'INR' }, '.orginal-price, .offer-div-new');
  shop('eBay', 'Worldwide', {
    'ebay.com': 'USD', 'ebay.co.uk': 'GBP', 'ebay.ca': 'CAD', 'ebay.com.au': 'AUD',
    'ebay.de': 'EUR', 'ebay.fr': 'EUR', 'ebay.es': 'EUR', 'ebay.it': 'EUR', 'ebay.ie': 'EUR',
    'ebay.at': 'EUR', 'ebay.be': 'EUR', 'ebay.nl': 'EUR', 'ebay.ch': 'CHF', 'ebay.pl': 'PLN',
    'ebay.com.sg': 'SGD', 'ebay.com.hk': 'HKD', 'ebay.com.my': 'MYR', 'ebay.ph': 'PHP',
  });
  shop('OLX', 'India', { 'olx.in': 'INR' });
  shop('Meesho', 'India', { 'meesho.com': 'INR' });
  shop('Takealot', 'South Africa', { 'takealot.com': 'ZAR' });
  shop('Walmart', 'US', { 'walmart.com': 'USD' });
  shop('Best Buy', 'US', { 'bestbuy.com': 'USD' });
  shop('AliExpress', 'Worldwide', { 'aliexpress.com': 'USD', 'aliexpress.us': 'USD' });
  shop('IKEA', 'Worldwide', { 'ikea.com': 'USD' });
  shop('Nykaa', 'India', { 'nykaa.com': 'INR' });
  shop('Tata CLiQ', 'India', { 'tatacliq.com': 'INR' }, '.ProductDescriptionPage__offerprice');
  shop('FirstCry', 'India', { 'firstcry.com': 'INR' }, '.r2_btm', { bare: 'label[content=INR] + [data-price]' });
  shop('Pepperfry', 'India', { 'pepperfry.com': 'INR' });
  shop('Decathlon', 'India', { 'decathlon.in': 'INR' });
  shop('Lenskart', 'Worldwide', { 'lenskart.com': 'INR' });
  shop('ASOS', 'Worldwide', { 'asos.com': 'GBP' });
  shop('Apple', 'Worldwide', { 'apple.com': 'USD' }, 'as-footnote, [data-autom=monthlyPrice]');
  shop('Purplle', 'India', { 'purplle.com': 'INR' });
  shop('Vijay Sales', 'India', { 'vijaysales.com': 'INR' });
  shop('John Lewis', 'UK', { 'johnlewis.com': 'GBP' }, null, { range: '[data-testid=product-card-price-now]' });

  Affordable.SITES = sites;
  Affordable.siteFor = hostname => {
    let host = hostname.toLowerCase();
    while (host.includes('.')) {
      if (hosts.has(host)) return hosts.get(host);
      host = host.slice(host.indexOf('.') + 1);
    }
    return null;
  };
})();
