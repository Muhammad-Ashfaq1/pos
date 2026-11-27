# Executive decision

**Go for discovery and a supervised demo with synthetic records. Hold paid operational rollout.** AutoServe can already demonstrate a counter sale, linked customer vehicle, saved cart, PDF and shop report. A shop moving its opening balances or relying on a service reminder would be trusting workflows the repository only partly implements. Pakistan is a credible first place to investigate. The best initial buyer and acceptable price still need field evidence.

## Ten findings that change the release decision

| # | Observed at the audit revision | Consequence and action |
|---|---|---|
| 1 | Public mail diagnostics invoke a configured sender with a caller-supplied recipient. Throttling is the route control. MAIL | Restrict diagnostics before exposing a paid pilot; verify with a mail fake. B01 |
| 2 | Shop suspension updates tenant-admin users. Existing employee sessions and customer requests traverse different middleware from the owner. ISO, TEN | Decide what each actor may read after suspension and enforce it consistently on every request. B02 |
| 3 | Checkout groups SKU quantities and locks stock, but a subsequent collection calculates from the existing order object. The order number is unique per tenant; retries lack an operation key. ORD, PAY | Keep the initial transaction, serialize later collections and make cashier retries safe. B03 |
| 4 | A return accumulates units for totals and overwrites quantities by item ID for restock. It also edits invoice lines and uses the product's unlocked current stock. RET | Fix repeated-line handling and establish reversible tax, wallet, cash and inventory postings. B04 |
| 5 | Checkout requires a customer ID and at least one product. A vehicle is nullable on the server; a labour fee cannot satisfy the product rule. POS | Add a true guest sale and a labour-only sale; time both at a counter. B06 |
| 6 | Product stock and sale quantity are integers. Catalog stock and cost can be edited without a receiving journal. STK, BULK | Pilot with sealed SKUs, sign opening counts, reconcile movements; defer fractional drums. B05/B16 |
| 7 | Vehicle profiles store a mutable odometer. The PDF reads that current field as miles. The service catalog has recurrence fields but no traced due-visit sender. VIS, CRM | Snapshot unit, date, oil and filter on the visit; start with an owner-verifiable due list. B07/B11 |
| 8 | A locked customer loyalty ledger and invoice payments exist. The invoice listing derives due days from the return period. ACC, CREDIT | Separate receivables, loyalty, settlement terms and cash close before calling this a khata. B09 |
| 9 | The central admin can assign a plan and expiry. The tenant access predicate checks status; no subscription settlement, grace, export or cancellation workflow was found. PLAN | Use a dated tenant billing record and enforce plan transitions even for manually settled pilots. B12 |
| 10 | A deployed-workflow definition and offline fallback exist. The service worker passes through writes, and this audit lacks a deployed revision and restore drill. OFF, OPS | Qualify an online-only pilot and complete a restore with financial tie-out before using live data. B10 |

Keys are expanded in the [evidence log](10-evidence-and-test-log.md). The authorization and money findings describe reviewed code. No production incidents or service availability are inferred.

## Five capabilities to demonstrate and preserve

1. **Saved counter work.** Per-shop, per-employee persisted carts hold multiple drafts and restore the active selection. CART includes a save/read/clear feature test in source.
2. **Estimate to paid order.** Non-estimate checkout groups requested quantities and validates locked tracked products; estimate conversion, mixed fees and tender rows can reuse this path. ORD/PAY.
3. **Customer self-service.** Customer-scoped API and web portal expose vehicle and order history and an own-order PDF; feature tests exercise access boundaries. PORT.
4. **Loyalty wallet.** Credit earning, redemption and adjustments write transactions against a locked balance. Its earning formula has executed unit coverage. CREDIT.
5. **Owner reporting.** Four report definitions share a filtered query/export path; permission, date range, estimate exclusion and XLSX assertions exist. REP.

## SWOT and positioning

| Strength | Weakness |
|---|---|
| Vehicle, sale, payment, portal and report paths already share shop identity. Returning customers have a reason to retain their account. | Counter entry is cumbersome for guests. Historical readings and costs cannot be reconstructed reliably, and sale/payment/refund paths have different locking semantics. |
| Opportunity | Threat |
| Win the short interval between a quick-lube customer's first and second visit with a locally printed bill, an accurate history and assisted migration that balances on day one. Test by collecting payment for a pilot. | Local vendors already publish reminders, khata, offline or thermal support. An incorrect balance or an unwanted reminder can lose the owner's trust in one shift. [Local comparisons](03-market-competitor-analysis.md) |

## Ten potential differentiators to test

Ranked hypotheses, not claims of uniqueness: (1) owner-signed opening count and khata, (2) a correct reversal the cashier can explain, (3) guest filter sale in under a minute, (4) prior oil/filter/mileage in one plate lookup, (5) shareable customer-owned invoice history, (6) consent-aware recall measured against a holdout, (7) PKR thermal output in both languages, (8) assisted migration with row-level exceptions, (9) safe recovery after an interrupted payment, (10) packaged-oil onboarding with irrelevant modules hidden. Only the portal, saved work and core document/credit paths have substantial implementation today. Compare outcomes on the same tasks at the same shop.

## Launch readiness by vertical

| Segment | Readiness and decisive gate |
|---|---|
| Quick lube | First candidate for packaged oil. Requires signed counts, guest checkout, correct documents and visit/return measurement. Bulk is a separate gate. |
| Independent garages | Limited fast-service pilot after quick-lube gates. Full repair workflow needs estimates with approvals and a job board. |
| Parts retail | Simple packaged SKU sales plausible after guest, price and return gates. Fitment-sensitive sales require local verification. |
| Parts wholesale | Hold for aliases, tiers, supplier receipts, credit terms and an opening-balance migration. |
| Tyres | Hold for size/position evidence and exchange/claim workflow. |
| Batteries | Hold for serial, warranty, core valuation and scrap accounting. |
| Detailing / car wash | Hold for labour-only bill, bay booking, package balance and consumables. |
| Motorcycles | Pilot only shop-defined basic services once identifiers and local templates pass shop review. |
| Fleet | Hold for authorization limits, monthly consolidation and vehicle-level allocation. |
| Body shops | Hold for supplement revisions, insurer/owner split and private evidence. |
| EV service | Hold for qualified assignment and verified work scope. Technical service recommendations require a licensed source or shop approval. |

**Decision gate.** Founder owns 20 interviews and 10 priced offers; seek at least three paid commitments. Engineering and QA own two-tenant isolation, payment/return conservation, printer and recovery evidence. A local accountant signs each pilot's fiscal eligibility. Require all relevant P0 acceptance records and named support coverage before handling operating data. Revisit the wedge if bulk dispensing, offline operation or regulated invoices are indispensable to most interested shops.
