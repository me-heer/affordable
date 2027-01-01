# Chrome Web Store listing: Affordable 2.0

Text to paste into the Chrome Web Store developer dashboard. Each section names the dashboard field it belongs to.

## Store listing tab

### Summary (short description)

The store shows the `description` in `src/manifest.json`, at most 132 characters. Proposed for 2.0, 91 characters:

```text
See how long you work to earn each price on the shops you use, based on your take-home pay.
```

The current manifest description, "How long would it take me to earn the amount of money I am spending right now?", also fits (78 characters) if the manifest is not changed.

### Description

```text
Affordable adds a small note beside each price on the shops you use: the hours or days you work to earn it.

Enter your monthly take-home pay once. With ₹80,000 a month over 22 eight-hour work days, a ₹2,000 pair of shoes reads "4.4 hours" and a ₹25,000 phone "6.9 days". Seeing a price as work time makes it easier to decide whether something is worth it.

What you can do
• See work time beside every price on supported shops.
• Point at a price to open a card with your working month drawn as its work days, with the days that price costs filled in.
• Show each price as a share of a month's pay instead of time.
• Colour the note by cost, so cheaper items read green and costlier ones red. Its dial also fills, so the colour is never the only signal.
• Round prices up, so ₹999 reads as ₹1,000. Point at the price to see the shop's figure.
• Set a per-item budget. Prices above it stay hidden until you point at them.
• Show notes only while you point at a price, if you prefer shops to look as they normally do.
• Pick the currency you are paid in. Prices in other currencies are converted with daily exchange rates.
• Type any price into the toolbar button to see what it would cost you.
• Switch Affordable off for one shop, or for all of them, from the toolbar button.

Supported shops
Affordable works on Amazon, Flipkart, Myntra, Ajio, Meesho, Nykaa, Tata CLiQ, Croma, BigBasket, eBay, AliExpress, Walmart, IKEA, Nike and more shops in India and around the world. Settings lists every shop it supports. To ask for another, open an issue at https://github.com/me-heer/affordable/issues/new.

What is new in 2.0
• Work time counts your own work days and hours, so small prices read in minutes and hours, not only whole days.
• Prices in other currencies are converted to the one you are paid in.
• A card that shows your working month when you point at a price.
• A new look for the notes, the toolbar button, settings and first run, in light and dark.
• Narrower permissions. Earlier versions could read every website. Affordable 2.0 runs only on the shops it supports.

Privacy
Your pay is never sent to us. Affordable keeps your settings in Chrome's storage, which Chrome sync can copy to your other browsers through your own Google account. Prices are read on your device and not sent anywhere. The only network request downloads exchange rates and carries none of your data. There are no analytics or ads.
```

### Category and language

- Category: Shopping
- Language: English

### Graphic assets

Upload in this order:

| Slot | File |
| --- | --- |
| Store icon (128x128) | `src/images/Affordable_Icon_128.png` |
| Screenshot 1 | `assets/store/1-prices.png` |
| Screenshot 2 | `assets/store/2-card.png` |
| Screenshot 3 | `assets/store/3-budget.png` |
| Screenshot 4 | `assets/store/4-popup.png` |
| Screenshot 5 | `assets/store/5-setup.png` |
| Small promo tile (440x280) | `assets/store/promo-tile-440x280.png` |
| Marquee promo tile (1400x560) | `assets/store/marquee-1400x560.png` |

All screenshots are 1280x800 PNGs without transparency.

### Additional fields

- Official URL: none
- Homepage URL: https://github.com/me-heer/affordable
- Support URL: https://github.com/me-heer/affordable/issues
- Video: https://www.youtube.com/watch?v=sQsiy999ENc (shows version 1, so leave it out if it should match 2.0)

## Privacy practices tab

### Single purpose

```text
Affordable shows, beside prices on supported shopping websites, how long the user has to work to earn each price, based on the take-home pay and working hours they enter.
```

### Permission justifications

storage:

```text
Saves the user's settings (monthly take-home pay, currency, work days and hours, display choices, per-item budget and the shops they switched off) with chrome.storage.sync, and keeps the latest currency exchange rates with chrome.storage.local.
```

activeTab:

```text
When the user opens the toolbar button, Affordable reads the address of the current tab to say whether that shop is supported and to offer a switch that turns Affordable off on that shop. It does not read other tabs or browsing history.
```

Host permissions (content scripts on the listed shop websites):

```text
Affordable runs only on the shopping websites it supports, where it finds the prices on the page and marks them so a note with the work time can be shown beside each one. It reads prices on the user's device and sends nothing from these pages anywhere. Earlier versions ran on every website; version 2.0 is limited to the listed shops.
```

### Remote code

```text
No, I am not using remote code. All scripts are in the extension package.
```

### Data usage

What user data do you plan to collect from users now or in the future?

- Personally identifiable information: No
- Health information: No
- Financial and payment information: Yes. The monthly take-home pay and per-item budget the user enters. They stay in Chrome's extension storage and reach Google's servers only through the user's own Chrome sync; the developer never receives them.
- Authentication information: No
- Personal communications: No
- Location: No
- Web history: No
- User activity: No
- Website content: No. Prices are read on the device and never sent.

Certifications, all ticked:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

Privacy policy URL:

```text
https://github.com/me-heer/affordable/blob/master/PRIVACY.md
```
