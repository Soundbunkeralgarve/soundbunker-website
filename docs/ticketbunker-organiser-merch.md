# Ticket Bunker organiser merchandise

Owner decisions confirmed 7 December 2026: organisers keep the merch profit; Ticket Bunker charges **€49 / £39 once per event**, with **no percentage of sales or profit**. Production, shipping, applicable taxes and payment processing remain actual costs. This is separate from the event listing fee. Do not silently convert this into a monthly subscription or per-order platform fee.

## Verified external setup

A separate **Ticket Bunker** API/manual-order store was created in the existing Printful account on 7 December 2026. Its store ID is **19200103**. The resulting signed-in page showed the Ticket Bunker store selected and an empty published product list:

https://www.printful.com/dashboard/product-templates/published/19200103

Existing Crude City and SOUNDBUNKER EU stores were visible. Do not reuse their store tokens or write organiser products/orders to either store. No products were published, purchases placed, billing method changed or API token generated during setup.

## What is built (8 December 2026)

Nothing below is switched on. Fee collection and customer sales each sit behind their own switch, both off by default. The database tables exist in production (empty) but the code is not deployed.

**Standard range.** Every organiser chooses from the same three products: T-shirt, hoodie, cap (`TB_MERCH_RANGE`). The cap is listed but cannot be designed yet: caps are embroidered, and only direct-to-garment front/back printing is supported so far.

**Creator** (`/organiser#merch`, `api/organiser-merch.js`)
- Before anything is written to Printful, the token is proven to belong to store 19200103. Any other store ID, or the token used by the Crude City / SoundBunker shops, is refused.
- Artwork rights: four separate statements must each be ticked and a full name typed on every save. The wording version, name, user and time are stored with the product.
- Product names are checked for adult wording, phone numbers and links.
- A new name or price keeps approved artwork. Only a change of product, sizes, colours or print sides needs new artwork (`revision`); every save bumps `version` so two windows cannot overwrite each other. A retried first save cannot create two drafts.
- Uploading again always replaces a stuck or failed file. Approved artwork needs an explicit "replace".
- One check runs at a time per file; a check that died is taken over after three minutes.
- Each check records the hash of the uploaded file, the hash of the print-ready PNG, the review model and the review policy version.
- The reviewer sees the artwork on each garment colour. A refusal, cut-off or unreadable answer goes to a person.
- "Could not check automatically" can be run again by the organiser. A rejected design can be sent to the team once with a note. Team decisions need a reason. Every automatic and human decision is kept in `tb_merch_reviews`.
- Print files: one transparent canvas per print area with the art already in position, so Printful has nothing to place. Hoodie backs can be set lower (`TB_MERCH_LOWER_BACK`, e.g. `146:4.5`), because the hood covers the top of the back print and Printful does not keep a requested position reliably.
- Previews cover every group of sizes with a different print area and are copied into our own private storage (Printful's links expire). Preview and upload requests are capped per hour.

**Fee** (`tb_merch_entitlements`)
- One row per organiser and event, enforced by the database. Pressing pay twice reopens the same payment page.
- The fee screen shows the exact tax split from the organiser's approved invoice tax rule (for mainland Portugal: €49.00 = €39.84 + €9.16 IVA at 23%). With no approved rule (UK organisers today) the fee cannot be paid.

**Costs and profit**
- "Check costs and profit" asks Printful for the real cost of one item per price band (sizes that cost more are shown separately), delivered in the organiser's country.
- `profit = price + delivery paid by buyer − VAT − Printful bill − card fee`. Ticket Bunker takes 0%.
- A product cannot go on sale without a paid fee, a preview and a cost check where no size loses money.

**Shop and checkout** (`/merch?event=…`, `api/merch.js`)
- Buyers pick colour, size and quantity, enter an address and get at most two delivery choices priced by Printful for that address: Standard and Fast. Fast is recommended and pre-selected, each shows "should arrive / may not arrive before the event", and a banner says so plainly.
- The server re-prices at checkout. If the total differs from what the buyer saw, nothing is charged and the new price is shown.
- The order row keeps an unchangeable record: Printful variant, artwork hashes, design revision, exact print file, address, quote.
- A link appears on the event page only when the organiser has products on sale.

**Payment, supplier and delivery** (`api/lib/ticketbunker-merch-orders.js`, `api/merch-sync.js`)
- Only the signed Stripe event, checked against the saved order (session, amount, currency, reference), marks an order paid. Replays change nothing.
- Work queue `tb_merch_jobs` with leases (`FOR UPDATE SKIP LOCKED`) and one job per dedupe key.
- Printful reference = order ID without hyphens (32 characters), fixed for life. After any uncertain answer the order is looked up by that reference before anything is created.
- Printful order is created as a draft, then confirmed only if: still paid, not refunded or disputed, not held, items match, Printful's price still leaves no loss, and `TB_MERCH_FUNDING_CONFIRMED=true`. Otherwise the order is held and the team is emailed.
- Printful webhooks are treated as a nudge: the store is checked, repeats are dropped, and the order is re-read from Printful. Every open order is also re-read at least hourly.
- Buyer emails, once each: confirmed, part sent, sent, problem, later than expected, delivered, refunded. "Delivered" is only sent on courier evidence, never on Printful's "fulfilled".
- My orders (signed-in buyers), organiser earnings (no buyer details), and team tools in the control room: review designs, pause a product, hold or release an order, refund, create a reprint draft.

### Money rules
All amounts are whole cents or pence. Printful's decimal text is read digit by digit, never as a float. Estimates round against the organiser (supplier costs, currency conversion and the card fee estimate round up). VAT inside a price rounds half up. The ledger (`tb_merch_ledger`) records what was actually charged and billed. Printful bills in euros; for a pound-priced event costs are converted at the ECB reference rate, with a 2% cushion on estimates only and no cushion in the ledger.

### How Printful is paid
Printful does not take the buyer's money and does not pay out profit. The buyer pays Ticket Bunker through Stripe. Separately, Printful charges the Ticket Bunker store's own wallet or saved card for printing, delivery and its tax when an order is confirmed. On 9 December 2026 the Printful billing page showed the Ticket Bunker store using the account's main card, in euros. Until `TB_MERCH_FUNDING_CONFIRMED=true` is set, every paid order stops as an unconfirmed draft and alerts the team.

### Paying organisers their profit
Built 9 December 2026 (`api/lib/ticketbunker-merch-payouts.js`, run by the `/api/merch-sync` worker every ten minutes). Ticket Bunker keeps none of it.
- **When.** An order's profit moves once the courier has confirmed delivery and `TB_MERCH_PAYOUT_DAYS` (default 30, the window buyers are given to report a fault) has passed. A parcel sent with no delivery confirmation counts as arrived 21 days after it left. Orders that are held, disputed or missing their final print cost wait.
- **How much.** The order's ledger total: sales and delivery collected, less VAT, printing, the card fee and any refund. A loss-making order (for example after a reprint) is recorded as nothing due and absorbed by Ticket Bunker, never charged to the organiser.
- **How.** A Stripe transfer to the organiser's verified Express account, tied to the buyer's charge (`source_transaction`, `transfer_group=tb_merch_order_<id>`), after re-reading the charge from Stripe: any refund or dispute Stripe knows about stops it and emails the team. Then one standard payout per organiser and currency, only from funds Stripe has already released, so ticket money waiting for the event settlement is never drawn on. Each step looks for its own earlier result in Stripe first, so a crash or a repeated run never moves money twice.
- **Refunds after payment.** A refund from the control room takes back the refunded share of the transfer (a Stripe transfer reversal; the reversed total is read back from Stripe). A refund or dispute made in Stripe directly raises an alert to check the transfer.
- **Where it shows.** The organiser's earnings box shows "paid to your bank" and "on its way"; the control room lists payouts.
- **Database.** `docs/ticketbunker-merch-payouts.sql` adds `tb_merch_payouts` and `tb_merch_payout_batches`. Not applied to production yet.

### Not built
- **Ticket + merch bundle in one payment.** Ticket payments are checked and settled by database functions that are not in this repository (`tb_reserve_paid_ticket_checkout`, `tb_record_ticket_payment`), and they require the charge to equal the ticket total exactly. A bundle needs those changed so the merch part is not paid out as ticket revenue. Today the event page links to the merch shop as a second purchase.
- **Invoice for the merch fee.** Listing-fee invoices are queued inside the database; the merch fee needs the same hook and a `merch_service` tax rule.
- **Caps** (embroidery) and any product that is not front/back direct-to-garment.

## Shotgun comparison, verified 7 December 2026

| Area | Shotgun's current published workflow | Ticket Bunker target |
| --- | --- | --- |
| Setup | Connect Shopify; define products, variants and shipping there | Create merch inside the organiser portal; organisers do not need their own Shopify subscription |
| Sales | Standalone event merch and ticket/merch bundles already exist | Offer both; bundle is an option, not required for merch purchases |
| Platform earnings | Shotgun advertises no merch fee | €49/£39 flat per event; explain the added design, print fulfilment and support service clearly |
| Variants | Current docs require all variants of a product to have the same price | Show the real margin for every variant before launch; don't silently underprice larger sizes |
| Cross-border | Current merch documentation says cross-border shipping is not supported | Enable only destinations actually supported and quoted by Printful; no blanket worldwide promise |
| Design approval | The reviewed documents describe a Shopify catalogue integration, not an integrated print preflight tool | Check originals, print size, placement and suitability before publication |
| Fulfilment and support | Merch dealer/shipper handles shipping problems | Printful produces and ships; Ticket Bunker gives buyers order tracking and proactive exception notifications |
| Reporting | Merch sold count is available; current standalone docs say it is not in the sales breakdown table | Show gross sales, supplier costs, tax, processing costs and organiser net profit separately from ticket revenue |

Sources:

- https://support-pro.shotgun.live/hc/en-us/articles/39986761432594-Sell-your-merch-on-Shotgun
- https://support-pro.shotgun.live/hc/en-us/articles/30280275490834-Sell-bundles-on-Shotgun
- https://support-pro.shotgun.live/hc/en-us/articles/39948070863634-Connect-your-Shopify-Store-to-Shotgun
- https://developers.printful.com/docs/
- https://help.printful.com/hc/en-us/articles/50264019148177-How-should-I-prepare-my-print-file-for-the-best-results
- https://help.printful.com/hc/en-us/articles/50262145635601-How-do-I-accept-payments-for-my-orders

## Configuration and installation

Both deployments are needed: the shared API (repository root, project `soundbunker-website-fgmk`) and the site (`ticketbunker-site/`, project `the-ticket-bunker`), which proxies `organiser-merch`, `merch` and `merch-admin`.

1. Database: `docs/ticketbunker-merch-schema.sql` was applied to project `mshjykmopgvvupmymgxb` on 8 December 2026 with the owner's go-ahead, after a check showed no merch tables, function or bucket existed. Verified afterwards: nine tables with row level security on, no browser (anon/authenticated) grants, `tb_merch_claim_jobs` not callable from a browser, bucket `ticket-bunker-merch` private with a 25 MB limit and no storage policies, zero rows.
2. Settings on the shared API project (all server-only; the owner adds secret values himself):

| Setting | What it is |
| --- | --- |
| `TB_MERCH_SHARE_ACCOUNT_TOKEN` | `true` to use the SoundBunker Printful account's existing token (`PRINTFUL_TOKEN`) for the separate Ticket Bunker store. Owner's choice, 8 Dec 2026. Works only if that token covers the whole account; calls are still sent to store 19200103 and checked first. |
| `TB_MERCH_PRINTFUL_TOKEN` | Token limited to the Ticket Bunker store. Saved in Vercel (Production) on 8 December 2026 with `TB_MERCH_PRINTFUL_STORE_ID`; not yet tested against Printful. |
| `TB_MERCH_PRINTFUL_STORE_ID` | `19200103` (any other value is refused) |
| `TB_MERCH_RANGE` | `tee:ID,hoodie:ID,cap:ID` once each blank is checked with Printful |
| `TB_MERCH_LOWER_BACK` | `hoodieID:inches`, e.g. `146:4.5` |
| `TB_MERCH_REVIEW_MODEL`, `ANTHROPIC_API_KEY` | Vision model for the design check. Without it designs wait for a person. |
| `TB_MERCH_OUTPUT_VAT_BPS` | VAT charged to buyers per country, e.g. `{"PT":2300,"GB":2000}`. Also the list of countries delivered to. Needs the accountant's answer. |
| `TB_MERCH_CARD_FEE` | Card fee estimate `bps,fixed cents,fixed pence`, e.g. `150,25,20` |
| `TB_MERCH_PRODUCTION_DAYS` | Printing days added to delivery estimates (default 5) |
| `TB_MERCH_WEBHOOK_KEY` | 32+ character secret in the Printful webhook address `/api/merch-sync?key=…` |
| `TB_MERCH_ALERT_EMAIL` | Where held or failed orders are reported |
| `TB_MERCH_FUNDING_CONFIRMED` | `true` only once the Printful store has a working billing method |
| `TB_MERCH_FEE_ENABLED` | `true` to let organisers pay the fee |
| `TB_MERCH_SALES_ENABLED` | `true` to open the shop (needs the fee switch too) |
| `TB_MERCH_PAYOUTS_ENABLED` | `true` to pay organisers their profit (needs the sales switch too) |
| `TB_MERCH_PAYOUT_DAYS` | Days after delivery before profit is paid, 7 to 90 (default 30) |

3. Register the Printful webhook for the store, pointing at `https://www.soundbunker.pt/api/merch-sync?key=…`.
4. Tests: `node --test test/ticketbunker-merch.test.mjs test/ticketbunker-merch-orders.test.mjs ticketbunker-site/test/gateway.test.mjs`. They use real image decoding, a local PostgreSQL engine for the schema and an in-memory database for the flows. They do not prove a live Printful, Stripe or email call.

Not yet checked against the live Printful API (no token): product IDs, stock-by-region field names, delivery rate IDs, whether Printful reports delivery at all, and the hoodie back position on a real preview.

## Required live acceptance evidence

One two-sided item must connect organiser draft → original hash → technical/visual approval → matching front/back supplier preview → correct colour/size → actual destination quote → fee entitlement → Stripe paid event → single Printful order → shipment/tracking → buyer update → organiser net ledger. Replay the payment and shipment events and simulate a supplier timeout to prove there are no duplicate orders, fees or messages. Then test a hold, partial shipment, delay and refund. These paths are not verified by the current implementation.

No live purchases, customer emails or organiser payouts have been performed as part of this draft.
