<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
  <img alt="Affordable: see prices as the work they take. ₹24,999 is 6.9 of the 22 days you work in a month." src="assets/banner.png">
</picture>

Affordable is a Chrome extension that shows how long you work to earn each price on the shops you use. Enter your take-home pay once, and a small note appears beside every price: 40 min, 3.4 hours, 6.9 days.

[Get Affordable from the Chrome Web Store](https://chrome.google.com/webstore/detail/affordable/cpkjnccpkemkddljkidlfplaakmhpfje) · [Watch the video](https://www.youtube.com/watch?v=sQsiy999ENc)

![Pointing at smart watch prices on Flipkart. A ₹650 watch opens a card with 1.4 hours of work. A watch over the ₹900 budget stays hidden until the pointer reaches it, then shows ₹1,000 and 2.2 hours. After scrolling, a ₹410 watch shows 54 minutes.](assets/demo.gif)

## What it does

- **Work time beside every price.** Each price gets a note with the hours or days it takes to earn, based on your pay, work days and hours.
- **A card with your month.** Point at a price to see your working month drawn as its work days, with the days that price costs filled in.
- **Share of pay.** Show each price as a percentage of a month's pay instead of time.
- **Colour by cost.** The dial on each note fills and warms from green to red as a price takes more of your month.
- **Round up prices.** ₹999 reads as ₹1,000, so a price just under a round number shows what it is. Point at it to see the shop's price.
- **A per-item budget.** Prices above it stay hidden until you point at them.
- **Only on hover.** Keep shops looking as they normally do, and show the note only while you point at a price.
- **Any currency.** Pick the currency you are paid in. Prices in other currencies are converted to it.
- **Per-shop switch.** Turn Affordable off for one shop, or for all of them, from the toolbar button.

The toolbar button also answers "what does this cost me?" for any price you type.

## Privacy

Affordable uses your pay only to work out the time, and we never receive it. Your settings are kept in `chrome.storage.sync`, so if you use Chrome sync, Chrome copies them through your Google account to browsers where you are signed in.

The extension asks only for the `storage` and `activeTab` permissions. Its one network request is for exchange rates: when Chrome starts or the extension is installed, it fetches the day's rates from [open.er-api.com](https://open.er-api.com) if its copy is more than a day old. That request carries no settings. Without it, Affordable uses the rates it ships with.

## Supported shops

| Region | Shops |
| --- | --- |
| Worldwide | AliExpress, Amazon, Apple, ASOS, eBay, IKEA, Lenskart, Nike |
| India | Ajio, Apollo Pharmacy, Bewakoof, BIBA, BigBasket, BlueStone, boAt, CaratLane, Cashify, Croma, Decathlon, DMart, Fabindia, FirstCry, Flipkart, GIVA, HealthKart, Hopscotch, IndiaMART, Libas, Licious, Lifestyle, Mamaearth, Manyavar, Meesho, Myntra, Netmeds, Noise, Nykaa, OLX, OnePlus, Pantaloons, Pepperfry, PharmEasy, Poorvika, Puma, Purplle, RedTape, Reliance Digital, Samsung, Shoppers Stop, Shopsy, Snapdeal, Snitch, SUGAR, Tata 1mg, Tata CLiQ, The Sleep Company, The Souled Store, Tira, Urban Ladder, Vijay Sales, Westside, Wooden Street, Xiaomi, Zara |
| Middle East | Noon |
| South Africa | Takealot |
| United Kingdom | John Lewis, Zalando |
| United States | Best Buy, Walmart |

The list lives in [src/sites.js](src/sites.js). Missing a shop? [Ask for it](https://github.com/me-heer/affordable/issues/new).

## Development

The extension is plain JavaScript with no build step. Load it in Chrome from `chrome://extensions` with Developer mode on: choose **Load unpacked** and pick the `src` folder.

- `src/manifest.json`, `src/background.js`: the extension and its service worker, which opens the welcome page on install and refreshes exchange rates.
- `src/core/`: prices, work time, settings and exchange rates.
- `src/sites.js`: the supported shops.
- `src/content.js`: finds prices on shop pages and marks them with attributes. It adds no elements.
- `src/content.css`: draws the note beside each price from those attributes, in system fonts.
- `src/card.js`: the card that opens when you point at a price.
- `src/ui/`: the toolbar popup, the settings page and the welcome page (`settings.html?welcome`).

Run the tests with:

```sh
npm install
npm test
```

The browser tests use Chrome through `puppeteer-core`. Set `CHROME_PATH` to a Chrome or Chromium binary if one is not found.

`assets/store/` holds the Chrome Web Store screenshots, promo tile and marquee.
