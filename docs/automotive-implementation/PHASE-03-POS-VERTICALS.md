# Phase 3 · pos verticals

| ID | Proposed touchpoints | Test obligation | Migration and rollback risk |
|---|---|---|---|
| B06 | SaveOrderRequest, new-order.js, OrderController, Currency, invoice templates | keyboard scan, slow connection, rounding, tax, offline error and physical prints | preserve registered customer links and old unit/currency assumptions on old orders |
| B07 | VehiclesRepository, Service, Order, PDF view | km/mi, changed owner, lower reading correction, date-only and cancelled visit | current odometer cannot populate past visits; allow unknown on historical records |
| B15 | Service, Order, ImageService, proposed jobs, revisions, assignments | change approval, overrun, bay conflict, no-show, comeback | distinguish existing estimates from signed versions; private media required |
| B16 | Product, SaveOrderRequest, service mappings, stock movements | mixed pack sizes, remainder, insufficient volume | never reinterpret existing integer count as litres; reconcile per SKU |
| B17 | Product, Vehicle, proposed fitments and warranty cases | mixed axle sizes, rotation, claim refusal and supplier credit | unverified legacy descriptions stay unmapped |
| B18 | Product, Order, supplier returns, proposed serialized units | duplicate serial, no trade-in, partial warranty, scrap reversal | opening scrap and serials need counted balances |
| B19 | Product, catalog search, proposed alias/fitment and deposit records | cross-brand collision, model year boundary, core return, wholesale discount | license restrictions and ambiguous part numbers; reversible supplier-scoped aliases |
| B20 | Service, proposed bookings, membership usage | parallel bookings, expiry, reverse consumption | paid balance must survive plan change |
| B23 | Vehicle, Service, RBAC, proposed qualifications | motorcycle frame ID, expired qualification and permission checks | retain free-text legacy identifiers without asserting compatibility |
| B27 | employee Blade, new-order.js, regional settings | screen reader, large text, 360px and 768px, long Urdu names | translation completeness and font support; retain original stored text |
