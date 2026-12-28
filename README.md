# COFFEE EAST — presentation website

An adaptive, buildless website using the brand assets, fonts, cafe photographs and menu data supplied for this project. The current demonstration Site is public.

## Run and check

The hosting root is `dist/`. No package installation or build step is needed. `node scripts/check.mjs` checks menu pricing, conditional modifiers, branch-specific prices and image references. `node --check dist/app.js` checks JavaScript syntax.

## Features

- Each new page visit starts with a required choice of one of five cafe addresses. Choosing a cafe opens its menu after a short stone-background introduction with the supplied EAST neon wordmark and spinning record. Switching cafes replays the introduction; reduced-motion mode uses a brief static transition. Menu-loading failures offer retry.

- Home, searchable branch menus, five cafes with detail pages and map links, and an about page.
- Adalet: 58 drinks imported from the supplied browser archive, using its variant and modifier schema.
- Other branches: 57 drink entries transcribed from the supplied common menu sheets, plus 33 food entries for Gorkogo, 10 for 60 let Oktyabrya, and 18 for Bakhchisaray.
- Branch-specific browser carts, drink customization, quantity edits and a test checkout. Carts and test orders persist locally.
- Russian UI, English and draft Crimean Tatar Cyrillic UI. Some product and modifier names retain their source language; professional language review is required.
- Demo profile and local menu editor. The editor changes only this browser and exports changes as JSON. It is not a production CMS.
- Per-cafe menu links suitable for QR codes. Access follows the current Site sharing settings.
- Reduced-motion preference, keyboard focus, native modal dialogs and a light/dark theme.
- A rotating vinyl cart shortcut uses the supplied record image, stays visible on desktop and mobile, and displays the current branch's item count. Rotation respects reduced-motion preferences.
- The original brand pattern appears on terracotta panels in the light theme and lavender panels in the dark theme, with glass-style header controls.
- The full background behind menu items repeats the original ornament at a smaller scale: pale cream in light mode and subtle warm black in dark mode, matching the supplied references.

## Data boundaries

Prices are not independently verified. Ambiguous tea size-to-price mappings and ambiguous alternative milk surcharges from screenshots were not guessed. Missing product pictures use a branded no-photo state. Cafe opening hours, contact information and unsupported claims have not been invented. Shared-menu modifier defaults are based on the Adalet archive and require branch confirmation. A printed common-menu price can therefore differ from an archived Adalet price.

`scripts/prepare-content.py` records the menu transcriptions and source image number. The original imported Adalet data lives in `dist/data/adalet.json` with local asset paths. Supplied photographs and logos have not been redrawn; cafe photographs are framed in CSS.

## Before a commercial launch

Confirm branch menus and prices, opening hours and contacts; approve translations and imagery rights; implement a server-backed CMS and real account sessions; choose hosting and ordering operations; connect email, POS and payment providers with server-side validation; add approved legal documents and production SEO. This version accepts no real payments, does not email login codes, and does not send orders to a cafe.

The demo is marked `noindex,nofollow`. This is intentional until content and production functionality are approved.

## Customizer restoration
All available modifier groups are shown expanded. Common-menu drinks now use the supplied archive’s recipe/category modifier defaults while preserving their own base size prices; branch-specific modifier surcharges still require confirmation. Plastic cup is +10 RUB per user instruction. Ice uses supplied zero-price options. No real payment is enabled.

## Pickup scheduling and supplied documents
The cart and checkout offer ASAP or a scheduled pickup today/tomorrow, in 15-minute slots from 08:00 through 22:00 using the supplied opening hours and Europe/Simferopol time (UTC+03). Past slots are rejected again on submission. Selection is retained per venue and stored in the local demo order as preparation.scheduledAt with explicit offset. Real order dispatch/payment is still not connected. Checkout includes separate unchecked offer acceptance and personal-data consent controls. Supplied Russian documents (revision 24.06.2026) are preserved in docs/legal and rendered with scripts/build-legal.py; they are user-provided copy, not a verification of operational compliance. Contact point names Adalet/TestCoffee follow the supplied contact copy; existing menu branch names remain unchanged.

English replaces Turkish in the language selector (RU / EN / QIR). Legacy `ce-lang=tr` preferences migrate to English. All 169 interface phrases, 116 menu names, categories and modifier labels have English translations, including pickup scheduling and checkout consent controls. User-supplied legal documents retain their original Russian text; English navigation explicitly labels those links as Russian.

## Laboratory sprint 2 (database)
See [db/README.md](db/README.md). Run `python3 db/server.py` for the
local SQLite-backed demo, or `python3 db/test_sprint.py` for its automated tests.
