# Chrome Web Store listing: Affordable 2.0

Text to paste into the Chrome Web Store developer dashboard. Each section names the dashboard field it belongs to.

## Store listing tab

### Summary (short description)

The store shows the `description` in `src/manifest.json`, at most 132 characters. It reads, in 91 characters:

```text
See how long you work to earn each price on the shops you use, based on your take-home pay.
```

### Description

Google rejected the first 2.0.0 submission (Yellow Argon, excessive keywords) because this text named 14 shops. Name at most five shops or brands here, link to the full list instead, and use no keyword more than five times. See the [keyword spam rules](https://developer.chrome.com/docs/webstore/program-policies/spam-faq#keyword-spam).

```text
Affordable puts a small note beside what you are about to buy: the hours or days you would work to earn it.

Enter your monthly take-home pay once. At ₹80,000 a month over 22 eight-hour days, a ₹2,000 pair of shoes reads "4.4 hours" and a ₹25,000 phone "6.9 days".

What you can do
• Point at a price to open a card that draws your month and fills in the days it costs.
• See the cost as a share of a month's pay instead of time.
• Colour notes by cost, from green to red. A small dial fills too, so colour is never the only signal.
• Round up, so ₹999 reads as ₹1,000.
• Set a per-item budget. Anything above it stays hidden until you point at it.
• Show notes only on hover, if you like pages to look as they normally do.
• Choose the currency you are paid in. Amounts in other currencies are converted with daily exchange rates.
• Type any amount into the toolbar popup to see how long it would take you to earn.
• Turn it off for one site, or for all of them, in one click.

Where it works
Version 2.0 supports 70 online stores, most of them in India. See the full list or ask for another at https://github.com/me-heer/affordable#supported-shops

What is new in 2.0
• Small amounts read in minutes and hours, not only whole days.
• Foreign amounts are converted to your own currency.
• The card that shows your month is new.
• Notes, popup, settings and first run have a new look, in light and dark.
• Permissions are narrower. Earlier versions could read every website. This one runs only on the stores it supports.

Privacy
We never receive your pay. Your settings stay in Chrome's storage, and Chrome sync may copy them through your own Google account. Amounts on a page are read on your device. The only network request downloads exchange rates and carries none of your data. There are no analytics or ads.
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
