# Phase 5 · growth

| ID | Proposed touchpoints | Test obligation | Migration and rollback risk |
|---|---|---|---|
| B08 | ProductsRepository, CustomersRepository, VehiclesRepository, report export | invalid units, duplicate SKU, leading zeros, reconciled totals | name matching can merge strangers; require owner mapping and leave ambiguous rows out |
| B11 | Service, Vehicle, notifications, proposed consent and outbox tables | fake provider, delay, reject, duplicate callback, timezone | unproven legacy permissions default to suppressed; pause queue without losing history |
| B25 | TenantDashboardService, ReportRegistry, billing events | cohort boundaries, returns, reactivations, zero denominator | annotate unknown historical attribution; no backfilled conversions |
| B29 | customer portal, notification outbox, proposed signed shares | negative feedback still receives same review invitation, privacy and unverified recommendation | start behind opt-in, revoke keys and drafts independently |
| B31 | regional settings, invoice view, onboarding checklist | compare signed specimen and rounding with print and refund | recheck on change of registration, rates or buyer class |
| B32 | public.home, DemoRequestController, proposed funnel events | deduplicate outlets, compare segments, count declined offers | keep volunteered research separate from production customer data |
