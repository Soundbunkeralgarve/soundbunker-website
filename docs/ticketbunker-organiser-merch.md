# Ticket Bunker organiser merchandise

Owner decisions confirmed 7 December 2026: organisers keep the merch profit; Ticket Bunker charges **€49 / £39 once per event**, with **no percentage of sales or profit**. Production, shipping, applicable taxes and payment processing remain actual costs. This is separate from the event listing fee. Do not silently convert this into a monthly subscription or per-order platform fee.

## Verified external setup

A separate **Ticket Bunker** API/manual-order store was created in the existing Printful account on 7 December 2026. Its store ID is **19200103**. The resulting signed-in page showed the Ticket Bunker store selected and an empty published product list:

https://www.printful.com/dashboard/product-templates/published/19200103

Existing Crude City and SOUNDBUNKER EU stores were visible. Do not reuse their store tokens or write organiser products/orders to either store. No products were published, purchases placed, billing method changed or API token generated during setup.

## What this change implements

- An Event Merch section inside the existing organiser portal, available at `/organiser#merch`; existing authentication is reused.
- Product drafts belonging to an organiser and their own event, in the organiser's existing EUR/GBP account currency.
- Live Printful catalogue lookup for an explicitly approved product allowlist. Actual in-stock size/colour combinations and each variant's front/back DTG printfile are checked. Missing stock or placement evidence excludes that option.
- Front only, back only or two-sided designs. Both sides must be supported by every selected variant. Cover-mode and non-DTG templates are excluded from this first release.
- Private immutable original uploads through scoped signed upload URLs, up to 25 MB; no artwork payload is sent through the website gateway. Server-side decoding limits images to 40 megapixels and rejects unsupported/corrupt/multi-page files.
- Orientation correction and sRGB PNG conversion without resampling the print original. Actual physical print size determines effective resolution; the same centred-fit coordinates feed preflight and Printful mockups.
- Automatic technical rejection for inadequate resolution and empty/fully transparent files. A separate visual check examines print suitability and contrast against the selected garment colours. The organiser confirms reproduction rights; a visual model cannot verify ownership.
- Review outcomes: approved, needs review, or rejected with reasons. Missing/unavailable visual review, ambiguous results and malformed responses cannot auto-approve. Existing approvals are tied to the exact product revision and original image hash. Changes require new uploads and checks.
- Asynchronous Printful product previews for compatible variants, with a minimum 10-second polling interval. The image is a supplier preview, not a generic AI mockup. Previews are temporary and do not publish products.
- Saved range, reopening drafts and review status. Product sales and service-fee collection remain disabled in this implementation.

The API and UI deliberately distinguish **artwork approved** from **available for sale**. There is no checkout endpoint, order worker, payout or pretend sales switch in this change.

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

The website's shared organiser service lives in the repository root `/api`. The Ticket Bunker deployment in `ticketbunker-site/` proxies this authenticated endpoint to `www.soundbunker.pt/api/organiser-merch`; both deploys are required.

1. Apply `docs/ticketbunker-merch-schema.sql` to the existing SoundBunker/Ticket Bunker Supabase project `mshjykmopgvvupmymgxb`. The schema was inspected before writing the migration; neither merch table existed. The migration is additive, enables RLS, revokes browser access and creates a private Storage bucket. It has not been applied to production by this change.
2. Obtain a token scoped to the new Printful store. Creating persistent API access in the browser requires action-time user confirmation. Do not ask the user to paste a token into ordinary chat or commit it to source control.
3. Configure server-only `TB_MERCH_PRINTFUL_TOKEN` and `TB_MERCH_PRINTFUL_STORE_ID=19200103`. Set `TB_MERCH_PRODUCT_IDS` only after verifying the exact blank product and print method with the live supplier. There is no guessed/default product inventory.
4. Configure `TB_MERCH_REVIEW_MODEL` to an actually available vision model in the existing Anthropic account. The existing server-only `ANTHROPIC_API_KEY` is used. Without a configured model, technically valid artwork is held for review.
5. Test the portal with a real authorised organiser and product allowlist in a preview deployment. The test suite uses real image decoding and a local PostgreSQL engine; it does not establish a successful live Printful call or browser acceptance.

## Remaining work before collecting the fee or opening customer sales

This list is unfinished implementation work, not a claim that the features exist.

### Price, fee and payment

- Collect the flat service fee once per organiser/event/currency, using a unique entitlement record and idempotent Stripe payment. Adding products must never create another fee. Show applicable VAT/IVA treatment in the actual final fee checkout; the total must remain the owner's agreed 49 EUR / 39 GBP unless explicitly changed.
- Reconcile the current Ticket Bunker Stripe account and Connect flow. Do not change ticket billing or mix merch money with studio/Crude City funds.
- Record the contracting seller, invoice/tax responsibilities and the chosen fulfilment funding mechanism. Printful does not collect the buyer's payment or split profit to organisers: the customer pays through our payment processor, and Printful separately charges its wallet/saved billing method for product, shipping and tax. Document how the central store is funded before confirming fulfilment and how organiser profit is released after actual costs/refunds. Never promise that a new card sale instantly funds the Printful wallet.
- Get server-side `/orders/estimate-costs` and shipping quotes for the exact destination, variant, quantity and both print sides. Include additional back-print costs, supplier tax, shipping, output tax, card fees and any FX. Block unavailable/expired/incomplete quotes and negative-profit combinations. Do not assume input VAT is recoverable.
- Profit arithmetic is `retail collected + shipping collected - output tax - total supplier bill - payment processing cost`; the once-per-event service fee is reported separately. The implemented helper rejects missing costs and has no percentage deduction.

### Storefront and order lifecycle

- Add merch cards to event pages, standalone merch checkout and optional ticket/merch bundles. Keep delivery details and shipping totals visible before payment. Buyers choose only supported colour/size pairs.
- Snapshot supplier variant ID, immutable artwork hash/revision, front/back files and exact position for each purchased item. The same geometry must be used for the displayed preview and fulfilled order. Hoodies need a verified lower-back preset so artwork does not disappear beneath the hood; don't add them to the allowlist until this is reviewed.
- Persist Printful-generated mockup images to owned storage before publishing. Temporary supplier URLs are only appropriate for this draft preview. Generate/check all variant template groups, not just the first compatible group used by the current preview action.
- Verify signed Stripe payment events against saved order, seller account, currency and total before any supplier order is created. A return URL or browser-supplied paid flag is never proof of payment. Keep ticket and physical goods state/refunds separate even in a bundle.
- Use a persistent idempotent outbox with leases and `FOR UPDATE SKIP LOCKED` for supplier handoff. A Printful `external_id` must be deterministic and at most 32 characters: a UUID with hyphens removed is suitable. After an uncertain create response, look up `/orders/@external_id` before retrying. Persist the returned supplier order ID before confirming. Do not generate a new external ID on a retry.
- Send to Printful as a draft first. Confirm only after paid status, precise cost bound, fulfilment funding, expected artwork and destination all pass. Never duplicate a confirmation or purchase automatically when cost has changed beyond the customer's approved total.
- Persist partial shipments and item-to-shipment mappings. Printful's `fulfilled` means shipped, not delivered; delivery requires actual carrier evidence.
- Build customer My Orders tracking and organiser reporting: sold units, sales, production/shipping/tax/card costs, refunds, net profit, available/pending/paid amounts, event service fee and supplier exceptions. Purchaser addresses must never leak across organiser accounts.
- Verify refund, cancellation and reprint behaviour separately for physical goods and tickets. Supplier reimbursement does not itself refund the buyer. Confirm the current applicable return rights; do not assume standard event merchandise loses consumer return rights merely because it was printed on demand.

### Automatic delivery checks

- Process supplier shipment/hold/failure events quickly, then reconcile all open orders hourly in case webhooks are missed. Verify webhook store/order identities and retrieve canonical order state before applying changes; an unsigned incoming payload must not mark goods delivered or authorise a refund.
- Alert for paid orders with no supplier handoff, supplier holds/failures, missing tracking, no carrier movement and delivery estimates being exceeded. Use actual supplier/carrier dates; no invented delivery promises.
- Trigger deduplicated buyer updates for accepted, shipped, partial shipment, delay/problem and confirmed delivery. Update organisers on exceptions requiring action. Keep retryable notification records with provider idempotency keys and an escalation trail.
- Show a dated revised estimate when confirmed, otherwise say the issue is being investigated. Continue checking until carrier-confirmed delivery, resolved replacement/refund or an explicitly recorded closure. Avoid sending the same delay email each hour.

## Required live acceptance evidence

One two-sided item must connect organiser draft → original hash → technical/visual approval → matching front/back supplier preview → correct colour/size → actual destination quote → fee entitlement → Stripe paid event → single Printful order → shipment/tracking → buyer update → organiser net ledger. Replay the payment and shipment events and simulate a supplier timeout to prove there are no duplicate orders, fees or messages. Then test a hold, partial shipment, delay and refund. These paths are not verified by the current implementation.

No live purchases, customer emails or organiser payouts have been performed as part of this draft.
