# Phase 2 · finance inventory

| ID | Proposed touchpoints | Test obligation | Migration and rollback risk |
|---|---|---|---|
| B03 | OrdersRepository, orders, order_payments, CreditService | DB-engine contention, timeout after commit, insufficient stock, rollback at each write | scope keys to tenant and operation; preserve legacy null keys and never replay historical payments |
| B04 | OrdersRepository, OrderController, order items, credit transactions | partial, full, duplicate line, mixed rate, damaged stock, credit-only | old returns encoded in notes and net quantities; preserve originals as legacy where reconstruction is ambiguous |
| B05 | ProductsRepository, Product, OrdersRepository | quantity conservation, concurrent receipt/sale, negative stock and reconciliation | mark opening snapshot on cutover date, reconcile before switching reads; never invent old movements |
| B09 | OrderPayment, PaymentsReport, OrdersRepository, cash session and postings | partial receipt, credit sale, transfer, change, refund, overnight shift | separate loyalty wallet, historic tender gross and opening receivables; signed opening balances |
| B13 | Product, proposed supplier, procurement, inventory and payables records | overreceipt, price change, duplicate delivery and return | separate opening payable from historical purchase; void by reversal |
| B14 | ProductsReport, SalesReport, ReportRegistry, stock movements | golden cost example, cutoff, zero-cost and unknown-cost SKU | freeze valuation policy per period; revalue via explicit adjustment |
