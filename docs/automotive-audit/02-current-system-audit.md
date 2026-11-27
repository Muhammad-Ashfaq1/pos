# Current system

At `e966a01e0032452ea259f7cf45331c718fa2a954`, the repository contains a Laravel shop/SaaS monolith and a Flutter customer client. Of 4,410 tracked files, 2,399 sit under the Vuexy reference template. Counting theme screens as working product modules would substantially overstate coverage. The source inventory at the end gives the actual applications, routes, controllers, services, repositories, models, migrations, tests and non-template screens.

## Runtime and packaging

| Surface | Evidence and deployment implications |
|---|---|
| Web/API | `composer.json:8-25` requires PHP ^8.3, Laravel ^13, Sanctum ^4.3, Spatie permissions ^7.3, Stancl tenancy ^3.10, Dompdf ^3.1, Laravel Excel ^3.1. Locally present, untracked composer.lock resolves Laravel 13.36.0, Sanctum 4.3.3, Spatie 7.4.2, tenancy 3.10.1, Dompdf 3.1.2 and Excel 3.1.70. Deployment may resolve other compatible versions. |
| UI | `package.json:5-16` declares Vite ^8 and Tailwind ^4, Laravel Vite plugin ^3, Axios and concurrently. Actual checkout runs Blade and client-side JS in public/assets, including a jQuery-driven workspace. npm lockfile tracked. PWA manifest + GET cache in `public/sw.js:36-73`. |
| Mobile | `mobile-app/pubspec.yaml:1-25` specifies pos_mobile 1.0.0+1, Dart ^3.5.0, Flutter, http, intl and shared_preferences. Android, iOS and web scaffolds. Entry, named routes, auth/session, HTTP client and dashboard repository. Staff run the web POS; the native client is customer-facing. No build or device installation in this audit. |
| Storage / deployment | Shared relational DB with tenant_id and permission teams. Product media use a configured filesystem. CLI entry artisan, web entry public/index.php, route groups in bootstrap/app.php, DB jobs and failed jobs migrations. GitHub workflow on develop configures PHP 8.3, installs production dependencies, transfers files, migrates and refreshes permissions/caches. No test gate visible in that workflow. DB engine, worker count, effective server document root, live release and uptime UNKNOWN. |

## Data and integration paths

```mermaid
flowchart LR
  Visitor --> Landing[Public Blade and demo request]
  Visitor --> Register[Register shop]
  Register --> Provision[SaveShopAction and approval]
  Provision --> DB[(Shared relational DB)]
  Staff --> Web[Employee or tenant Blade and JS]
  Web --> Gate[Session, tenant context, permissions]
  Gate --> Orders[Validation and OrdersRepository]
  Orders --> DB
  Orders --> Credit[CreditService]
  Credit --> DB
  Gate --> Report[Report definition and query]
  Report --> XLSX[Excel download]
  Gate --> PDF[Dompdf or print view]
  PDF --> Mail[Invoice email]
  Gate --> Media[Product images on configured disk]
  Customer --> Portal[Web portal or Flutter]
  Portal --> API[Customer session or Sanctum API]
  API --> DB
  DB --> Notify[Queued account notifications]
  Notify --> MailTransport[Configured mail transport]
```

```mermaid
erDiagram
  TENANT ||--o{ USER : employs
  PLAN o|--o{ TENANT : assigned
  TENANT ||--o{ CUSTOMER : owns
  CUSTOMER ||--o{ VEHICLE : has
  CUSTOMER o|--o{ ORDER : purchases
  VEHICLE o|--o{ ORDER : associated
  ORDER ||--o{ ORDER_ITEM : snapshots
  ORDER ||--o{ ORDER_PAYMENT : receives
  PRODUCT o|--o{ ORDER_ITEM : referenced
  SERVICE ||--o{ SERVICE_PRODUCT : maps
  PRODUCT ||--o{ SERVICE_PRODUCT : used_in
  CUSTOMER ||--o{ CUSTOMER_CREDIT_TRANSACTION : holds
  USER ||--o{ ORDER_CART : resumes
  DISCOUNT_GROUP o|--o{ CUSTOMER : classifies
```

The ER diagram shows the storage relationship for an optional order/customer link. The current web request requires a customer. A vehicle has one customer foreign key; changing that row cannot represent a time-bounded owner history. A cart can hold many drafts in its JSON payload, with one record per tenant/user. Product and service categories are distinct. Product has a direct optional service link and separate service-products mappings with quantity/unit. The stored service fee list and checked-out product quantities determine what was billed. Reconcile mapped consumables against actual issue before claiming automatic service costing. [Evidence keys VEH, POS, CART, SVC and ORD](10-evidence-and-test-log.md)

## Request and lifecycle trace

| Stage | Current path and limitation |
|---|---|
| Prospect → demo | Public landing and static plan cards, demo request POST with validation/throttle, central admin queue. Marketing advertises service reminders. No observed reminder scheduler and no observed lead-to-paid analytics. See `resources/views/public/home.blade.php:347-363`, `routes/web.php:29-45` and `routes/admin.php:9-30`. |
| Register → operate | Auth form → RegisterTenantShopAction → SaveShopAction → tenant, admin user, permission defaults and types in transaction. Pending/approved/rejected/suspended transitions and email verification have independent gates. Owner completes branding, regional, operations, invoice and notification settings. Status changes notify owner. Current lifecycle is operator-assisted. TEN, REG. |
| Trial → upgrade/downgrade | Central plan includes price, trial_days, duration and billing cycle. Admin assigns plan/expiry. Approval gates and expiry fields are distinct. No trial-start event, automatic expiry policy, paid renewal, credit calculation, delinquency retry or customer self-service change was found. PLAN. |
| Cancellation → exit | Operator can suspend a shop. Full export, billing cancellation, deletion authorization/retention, deletion request and restore evidence are missing or operationally unknown. A report XLSX is scoped to one report, not a restorable shop archive. SUP, REP, OPS. |
| Cashier → bill | Validate tenant IDs, customer/vehicle ownership, active SKUs, positive integer qty and fees. Load current prices and group stock by product. Branch for estimate/invoice/paid sale. Commit order, lines, tender and applicable wallet/stock. Print browser/PDF or email. Frozen product details coexist with mutable vehicle fields in PDF. POS, ORD, VIS. |
| Return → books | Date/status guard then server checks available quantity and calculated refund; writes negative payment, net order/line values, notes and updated stock. Missing accounting period/immutable credit note, validated tax allocation and concurrent replenishment guarantees. RET. |
| Owner → export | Report controller resolves one definition and renders, filters or exports through reusable query. Customers, payments, sales, products. Tests cover role denial, ranges, estimate exclusion and XLSX. Audit metadata, export size/PII limits and money reconciliation need checks. REP. |
| Customer → history | Web session and Sanctum token endpoints share service; own orders, vehicles, credit, own PDF, password flows. Native app has login, password help, splash and dashboard, with persisted bearer token. Web screen coverage exceeds native screens. PORT, MOB. |

## Reuse, debt and UX

- Reuse tenant-aware policies, service BOM, locked credit writer, existing report registry and user-scoped cart. Interface bindings in `app/Providers/AppServiceProvider.php:41-61` allow scoped changes. A second POS application would duplicate the hardest financial paths.
- OrdersRepository mixes validation, pricing, stock posting, estimate conversion, refunds, collection and UI projection across more than 2,100 lines. Conversion via store and via addPayment use different lock boundaries. Extract the shared posting contract behind existing callers once golden tests cover both paths. A wholesale repository rewrite would make historical behaviour harder to establish.
- Catalog repositories follow a repeated listing/form pattern; existing slug and surface helpers already centralize a part of it. Keep separate product/service validation. Tenant creation seeds default product types in a created hook and in the provisioning action; an idempotence test exists. Consolidate only if both direct and assisted provisioning keep working. `app/Models/Tenant.php:21-25`, `app/Actions/Admin/SaveShopAction.php:100-113`.
- The new-order controller loads all active product IDs and names for the card form (`app/Http/Controllers/Employee/OrderController.php:64-76`); a large parts catalog can inflate the initial response even when POS search is paged. Measure first byte, transferred bytes and operator time with a synthetic 10,000-SKU catalog, then lazy-load on card creation if needed. Dashboard has several aggregate queries per request. Returns listing counts and paginates before filtering the collection, so visible page lengths and totals can diverge. Benchmark tenant-sized datasets and EXPLAIN chronological/search queries before adding indexes. Leading-wildcard searches need measured selectivity. `app/Repositories/OrdersRepository.php:1724-1783`, `app/Services/TenantDashboardService.php:34-110`, `app/Models/Product.php:140-154`.
- Product card renderers duplicate HTML interpolation and escaping. Search, no-item text, invalid customer marking and server error feedback exist. Keyboard navigation, scanner Enter handling, touch targets, contrast, RTL direction, focus restoration, browser zoom and physical paper clipping are unmeasured. Compare 360 px and 768 px widths, a long Urdu item name, a label with punctuation and a rejected sale while preserving the draft. UX, REG, PDF.
- Public product photos, shop logos and identity/profile images need different retention decisions from private inspection evidence. Existing product image request restricts file types, count and size. Retain its ownership checks; use a private path for future vehicle evidence. `app/Http/Requests/Tenant/Images/UploadImageRequest.php:20-32`, `app/Services/ImageService.php:97-126`.
- Current accounting consists of order totals, tender rows, wallet transactions and aggregate reports. The audit found no balanced journal, chart of accounts, purchases subledger or inventory cost layers. Stock × current cost is a current estimate. Operating profit cannot be deduced from receipts. ACC, COST, PROC.

## Route and module inventory

| Entrypoint | Working tree scope |
|---|---|
| routes/web.php and routes/auth.php | Landing, sitemap, manifest, demo, diagnostic mail; register/login/logout, reset and verification, account profile/password and theme. |
| routes/admin.php | Central dashboard, shop listing/save/status, impersonation, demo requests and plans. |
| routes/tenant.php | Owner/authorized staff dashboard, reports, orders/estimates/payments/returns/invoices, catalog classes and images, people/vehicles/credit, discount/group/cards, role/permission management, shop settings. |
| routes/employee.php | Permission-filtered bottom or sidebar navigation; dashboard and mix preferences, POS/cart, order detail/print/PDF/email, invoices, returns, customers/vehicles, product search, cards, reports. |
| routes/api.php and routes/customer.php | Customer v1 login/register/reset/logout, profile, dashboard, orders/credits/vehicles; web portal, token bridge, scoped PDF. No order-taking native API for a cashier found. |
| routes/console.php and app/Console | Permission synchronization, demo data command and framework example. Four queued notifications cover account/portal/status messages. No service-recall scheduler in these entrypoints. |
| tests/ and mobile-app/test | Feature sources cover credit/portal, returns, carts, cards, report filtering/export, settings/product creation, role access and workspace rendering. Unit suite covers earning and example; Flutter widget source exists. Runtime scope in [test log](10-evidence-and-test-log.md). |

## File-level source inventory

Prefixes plus filenames form repo-relative paths. Ranges are whole-file locators for discovery; use the narrower [evidence register](10-evidence-and-test-log.md) for conclusions. Blade components, templates and migrations show surfaces and storage only. This list excludes stock theme demos and vendored libraries.

| Directory | Files |
|---|---|
| `app/Actions/Admin/` | `ChangeTenantStatusAction.php:1-92`, `SaveShopAction.php:1-145` |
| `app/Actions/Auth/` | `RegisterTenantShopAction.php:1-25` |
| `app/Actions/Tenant/Services/` | `SyncServiceProductsAction.php:1-70` |
| `app/Console/Commands/` | `SeedAlRuknAlThakiDemo.php:1-271`, `SyncPermissions.php:1-37` |
| `app/Enums/` | `DefaultProductType.php:1-90`, `DemoRequestStatus.php:1-36`, `PlanDuration.php:1-71`, `TenantStatus.php:1-51` |
| `app/Exceptions/` | `InvalidTenantStatusTransitionException.php:1-13` |
| `app/Exports/` | `ReportExport.php:1-58` |
| `app/Helpers/` | `FileUploadManager.php:1-97` |
| `app/Http/Controllers/` | `AccountSettingsController.php:1-128`, `Controller.php:1-12`, `DiscountGroupController.php:1-115`, `MailTestController.php:1-100`, `ReportController.php:1-92`, `SharedDataController.php:1-278`, `ThemePreferencesController.php:1-102` |
| `app/Http/Controllers/Admin/` | `DashboardController.php:1-28`, `DemoRequestController.php:1-66`, `PlanController.php:1-70`, `TenantController.php:1-141` |
| `app/Http/Controllers/Api/Customer/` | `AuthController.php:1-136`, `CreditController.php:1-62`, `DashboardController.php:1-103`, `OrderController.php:1-52`, `ProfileController.php:1-41`, `VehicleController.php:1-27` |
| `app/Http/Controllers/Auth/` | `AuthController.php:1-247` |
| `app/Http/Controllers/Customer/` | `PortalController.php:1-136` |
| `app/Http/Controllers/Employee/` | `CardController.php:1-57`, `InvoiceController.php:1-109`, `OrderCartController.php:1-246`, `OrderController.php:1-382`, `PanelController.php:1-230`, `WorkspacePreferencesController.php:1-87` |
| `app/Http/Controllers/Public/` | `DemoRequestController.php:1-23` |
| `app/Http/Controllers/Tenant/` | `CardController.php:1-124`, `CategoryController.php:1-86`, `CustomerController.php:1-199`, `DashboardController.php:1-34`, `DiscountController.php:1-97`, `DropdownController.php:1-381`, `EcommerceController.php:1-23`, `ImageController.php:1-101`, `ProductController.php:1-82`, `ProductTypeController.php:1-86`, `RolesPermissionsController.php:1-316`, `ServiceCategoryController.php:1-86`, `ServiceController.php:1-104`, `ShopSettingsController.php:1-163`, `SubCategoryController.php:1-94`, `VehicleController.php:1-116` |
| `app/Http/Middleware/` | `EnsureActiveUser.php:1-33`, `EnsureCentralUser.php:1-25`, `EnsureEmailIsVerified.php:1-18`, `EnsureEmployeePanelAccess.php:1-37`, `EnsureImpersonatingSession.php:1-19`, `EnsureTenantIsApproved.php:1-46`, `InitializeAccountContext.php:1-29`, `InitializeTenancyForCustomer.php:1-49`, `InitializeTenancyFromAuthenticatedUser.php:1-47`, `IsSuperAdmin.php:1-28` |
| `app/Http/Requests/Admin/` | `ChangeTenantStatusRequest.php:1-34`, `SavePlanRequest.php:1-27`, `SaveShopRequest.php:1-75` |
| `app/Http/Requests/Auth/` | `ForgotPasswordRequest.php:1-20`, `LoginRequest.php:1-22`, `RegisterShopRequest.php:1-39`, `ResetPasswordRequest.php:1-22` |
| `app/Http/Requests/Concerns/` | `ValidatesCardPayload.php:1-160` |
| `app/Http/Requests/` | `CreateDiscountGroupRequest.php:1-84` |
| `app/Http/Requests/Employee/Cards/` | `SaveCardRequest.php:1-51` |
| `app/Http/Requests/Employee/Orders/` | `SaveOrderRequest.php:1-323` |
| `app/Http/Requests/Public/` | `StoreDemoRequestRequest.php:1-33` |
| `app/Http/Requests/Reports/` | `ReportFilterRequest.php:1-34` |
| `app/Http/Requests/Tenant/Cards/` | `SaveCardRequest.php:1-86` |
| `app/Http/Requests/Tenant/Categories/` | `SaveCategoryRequest.php:1-73` |
| `app/Http/Requests/Tenant/Customers/` | `SaveCustomerRequest.php:1-101` |
| `app/Http/Requests/Tenant/Discounts/` | `SaveDiscountRequest.php:1-115` |
| `app/Http/Requests/Tenant/Images/` | `UploadImageRequest.php:1-42` |
| `app/Http/Requests/Tenant/ProductTypes/` | `SaveProductTypeRequest.php:1-73` |
| `app/Http/Requests/Tenant/Products/` | `ListProductsRequest.php:1-56`, `SaveProductRequest.php:1-327` |
| `app/Http/Requests/Tenant/ServiceCategories/` | `SaveServiceCategoryRequest.php:1-77` |
| `app/Http/Requests/Tenant/Services/` | `SaveServiceRequest.php:1-143` |
| `app/Http/Requests/Tenant/Settings/` | `BaseShopSettingsRequest.php:1-20`, `SaveShopBrandingSettingsRequest.php:1-38`, `SaveShopGeneralSettingsRequest.php:1-58`, `SaveShopNotificationsSettingsRequest.php:1-26`, `SaveShopOperationsSettingsRequest.php:1-80`, `SaveShopOrderInvoiceSettingsRequest.php:1-23`, `SaveShopRegionalSettingsRequest.php:1-44` |
| `app/Http/Requests/Tenant/SubCategories/` | `SaveSubCategoryRequest.php:1-82` |
| `app/Http/Requests/Tenant/Vehicles/` | `SaveVehicleRequest.php:1-156` |
| `app/Http/Resources/Customer/` | `CreditTransactionResource.php:1-33`, `CustomerResource.php:1-39`, `OrderResource.php:1-46`, `VehicleResource.php:1-28` |
| `app/Mail/` | `ShareOrderMail.php:1-115` |
| `app/Models/` | `Card.php:1-190`, `Category.php:1-69`, `Customer.php:1-164`, `CustomerCreditTransaction.php:1-57`, `DemoRequest.php:1-59`, `Discount.php:1-102`, `DiscountCard.php:1-17`, `DiscountGroup.php:1-69`, `Image.php:1-81`, `Order.php:1-126`, `OrderCart.php:1-30`, `OrderItem.php:1-42`, `OrderPayment.php:1-40`, `Plan.php:1-86`, `Product.php:1-161`, `ProductType.php:1-64`, `Service.php:1-96`, `ServiceCategory.php:1-63`, `ServiceProduct.php:1-41`, `SubCategory.php:1-74`, `Tenant.php:1-373`, `User.php:1-170`, `Vehicle.php:1-79` |
| `app/Models/Concerns/` | `BelongsToTenant.php:1-86`, `FiltersByDateRange.php:1-60`, `HasImages.php:1-31` |
| `app/Notifications/Auth/` | `QueuedResetPassword.php:1-36`, `QueuedVerifyEmail.php:1-33` |
| `app/Notifications/` | `CustomerPortalLinkNotification.php:1-59`, `TenantStatusChangedNotification.php:1-42` |
| `app/Policies/` | `CardPolicy.php:1-54`, `CategoryPolicy.php:1-46`, `CustomerPolicy.php:1-56`, `DiscountPolicy.php:1-46`, `ProductPolicy.php:1-53`, `ProductTypePolicy.php:1-46`, `ServiceCategoryPolicy.php:1-46`, `ServicePolicy.php:1-46`, `SubCategoryPolicy.php:1-46`, `TenantPolicy.php:1-41`, `VehiclePolicy.php:1-56` |
| `app/Providers/` | `AppServiceProvider.php:1-72` |
| `app/Reports/` | `CustomersReport.php:1-118`, `PaymentsReport.php:1-114`, `ProductsReport.php:1-122`, `ReportDefinition.php:1-240`, `ReportRegistry.php:1-68`, `SalesReport.php:1-152` |
| `app/Reports/Support/` | `ReportOptions.php:1-49` |
| `app/Repositories/` | `CardsRepository.php:1-385`, `CategoriesRepository.php:1-155`, `CustomersRepository.php:1-284`, `DiscountsRepository.php:1-230`, `OrdersRepository.php:1-2138`, `PlansRepository.php:1-149`, `ProductTypesRepository.php:1-164`, `ProductsRepository.php:1-407`, `ReportsRepository.php:1-51`, `ServiceCategoriesRepository.php:1-156`, `ServicesRepository.php:1-245`, `ShopSettingsRepository.php:1-430`, `SubCategoriesRepository.php:1-174`, `VehiclesRepository.php:1-390` |
| `app/Repositories/Interface/` | `CardRepositoryInterface.php:1-31`, `CategoryRepositoryInterface.php:1-18`, `CustomerRepositoryInterface.php:1-20`, `DiscountRepositoryInterface.php:1-20`, `OrderRepositoryInterface.php:1-27`, `ProductRepositoryInterface.php:1-20`, `ProductTypeRepositoryInterface.php:1-18`, `ReportRepositoryInterface.php:1-25`, `ServiceCategoryRepositoryInterface.php:1-18`, `ServiceRepositoryInterface.php:1-20`, `ShopSettingsRepositoryInterface.php:1-24`, `SubCategoryRepositoryInterface.php:1-18`, `VehicleRepositoryInterface.php:1-20` |
| `app/Repositories/Support/Concerns/` | `HandlesCatalogSlugs.php:1-36` |
| `app/Services/` | `CreditService.php:1-145`, `CustomerPortalService.php:1-244`, `ImageService.php:1-218`, `TenantDashboardService.php:1-315` |
| `app/Support/` | `AccountSettings.php:1-98`, `AppTheme.php:1-228`, `Currency.php:1-304`, `CustomerVehicleSurface.php:1-64`, `DashboardDateRange.php:1-77`, `EmployeeNavigation.php:1-272`, `OrderSurface.php:1-89`, `ProductMixCards.php:1-269`, `ProductSurface.php:1-77`, `SalesMixQueries.php:1-65`, `TableFragment.php:1-49` |
| `app/Support/Permissions/` | `PermissionSyncService.php:1-99`, `PermissionTeamScope.php:1-17`, `TenantPermissionTeamResolver.php:1-51` |
| `app/Support/Tenancy/` | `TenantContext.php:1-61` |
| `bootstrap/` | `app.php:1-62`, `providers.php:1-7` |
| `config/` | `app.php:1-139`, `auth.php:1-123`, `cache.php:1-130`, `database.php:1-184`, `filesystems.php:1-80`, `logging.php:1-132`, `mail.php:1-131`, `permission.php:1-206`, `queue.php:1-129`, `sanctum.php:1-87`, `services.php:1-38`, `session.php:1-233`, `tenancy.php:1-161` |
| `database/migrations/` | `0001_01_01_000000_create_users_table.php:1-66`, `0001_01_01_000001_create_cache_table.php:1-35`, `0001_01_01_000002_create_jobs_table.php:1-57`, `2019_09_15_000010_create_tenants_table.php:1-61`, `2019_09_15_000020_create_domains_table.php:1-33`, `2026_04_10_133819_create_permission_tables.php:1-137`, `2026_04_11_080419_add_tenant_fk_to_users_table.php:1-33`, `2026_04_13_180000_align_users_for_single_database_tenancy.php:1-24`, `2026_04_13_222852_convert_tenant_primary_key_to_bigint_auto_increment.php:1-143`, `2026_04_14_000000_refactor_tenant_schema_for_single_database_saas.php:1-182`, `2026_04_14_000100_enable_permission_teams.php:1-133`, `2026_04_14_000200_drop_legacy_tenant_id_column.php:1-24`, `2026_04_22_000000_create_categories_table.php:1-35`, `2026_04_22_120000_add_slug_to_categories_table.php:1-60`, `2026_04_23_000000_create_sub_categories_table.php:1-39`, `2026_04_23_010000_create_products_table.php:1-53`, `2026_04_23_020000_create_images_table.php:1-38`, `2026_04_23_030000_create_services_table.php:1-42`, `2026_04_23_030100_create_service_products_table.php:1-31`, `2026_04_23_040000_create_customers_table.php:1-42`, `2026_04_23_040100_create_vehicles_table.php:1-41`, `2026_04_23_050000_create_discounts_table.php:1-45`, `2026_05_07_140000_convert_stock_columns_to_integer.php:1-72`, `2026_05_08_195447_create_discount_groups_table.php:1-36`, `2026_05_09_090000_create_orders_table.php:1-58`, `2026_05_11_080000_add_payment_fields_to_orders_table.php:1-40`, `2026_05_11_210732_add_discount_group_id_to_customers_table.php:1-29`, `2026_05_13_162448_add_discount_fields_to_orders_table.php:1-32`, `2026_05_15_132808_add_min_limits_in_discount_groups.php:1-32`, `2026_05_15_150000_add_discount_id_to_products_table.php:1-23`, `2026_05_15_160000_add_discount_id_to_customers_table.php:1-27`, `2026_05_15_170000_add_service_fee_details_to_orders_table.php:1-26`, `2026_05_18_090000_add_service_id_to_orders_table.php:1-34`, `2026_05_20_090000_create_product_types_table.php:1-36`, `2026_05_20_090100_add_product_type_id_to_products_table.php:1-96`, `2026_05_20_093000_fix_discount_groups_slug_unique_per_tenant.php:1-46`, `2026_06_09_000000_create_order_payments_table.php:1-28`, `2026_06_09_010000_create_demo_requests_table.php:1-36`, `2026_06_09_072052_create_personal_access_tokens_table.php:1-33`, `2026_06_09_072057_add_portal_auth_fields_to_customers_table.php:1-36`, `2026_06_09_072120_create_customer_credit_transactions_table.php:1-34`, `2026_06_09_072121_add_credit_applied_to_orders_table.php:1-25`, `2026_06_09_072121_add_credit_earn_fields_to_discount_groups_table.php:1-32`, `2026_06_09_073228_add_password_reset_to_customers_table.php:1-24`, `2026_06_25_000000_create_order_carts_table.php:1-26`, `2026_07_09_000000_create_cards_table.php:1-36`, `2026_07_13_000000_add_card_details_to_orders_table.php:1-24`, `2026_07_27_152755_add_avatar_to_users_and_customers_tables.php:1-30`, `2026_08_04_172427_add_logo_to_tenants_table.php:1-22`, `2026_08_04_200000_add_is_invoice_to_orders_table.php:1-24`, `2026_08_04_202100_add_invoice_date_to_orders_table.php:1-22`, `2026_08_10_020000_add_theme_preferences_to_users_and_tenants.php:1-32`, `2026_08_12_120000_add_employee_nav_mode_to_users_table.php:1-22`, `2026_08_12_140000_add_employee_product_mix_cards_to_users_table.php:1-22`, `2026_08_20_120000_create_service_categories_table.php:1-66`, `2026_08_20_130000_backfill_service_categories_from_product_categories.php:1-96`, `2026_08_20_140000_rename_service_categories_to_professional_names.php:1-87`, `2026_08_20_150000_add_service_id_to_products_table.php:1-33`, `2026_08_20_160000_rename_services_code_to_slug.php:1-86`, `2026_08_26_000000_remove_discount_rule_columns.php:1-30`, `2026_08_28_000001_add_subscription_plans_support.php:1-52`, `2026_08_28_000002_add_duration_type_to_plans.php:1-40`, `2026_09_14_200000_seed_default_product_types_for_all_tenants.php:1-52` |
| `database/seeders/` | `ApprovedShopSeeder.php:1-233`, `CustomerPortalDemoSeeder.php:1-188`, `DashboardDemoSeeder.php:1-192`, `DatabaseSeeder.php:1-26`, `PermissionSeeder.php:1-94`, `PlanSeeder.php:1-67`, `RolePermissionSeeder.php:1-225`, `RoleSeeder.php:1-34`, `SalesDocumentsDemoSeeder.php:1-229`, `SuperAdminSeeder.php:1-30`, `TenantCatalogSeeder.php:1-1254`, `TenantEmployeeSeeder.php:1-50`, `TenantRoleUserSeeder.php:1-64` |
| `mobile-app/lib/app/` | `app.dart:1-27` |
| `mobile-app/lib/app/routes/` | `app_routes.dart:1-8` |
| `mobile-app/lib/app/theme/` | `app_colors.dart:1-35`, `app_radius.dart:1-19`, `app_shadows.dart:1-22`, `app_spacing.dart:1-20`, `app_text_styles.dart:1-119`, `app_theme.dart:1-85` |
| `mobile-app/lib/core/api/` | `api_client.dart:1-106`, `api_config.dart:1-35`, `api_exception.dart:1-67` |
| `mobile-app/lib/core/` | `app_services.dart:1-14` |
| `mobile-app/lib/core/auth/` | `auth_session.dart:1-45` |
| `mobile-app/lib/core/navigation/` | `app_transitions.dart:1-77` |
| `mobile-app/lib/core/widgets/` | `app_buttons.dart:1-94`, `app_controls.dart:1-28`, `app_glass.dart:1-338`, `app_logo.dart:1-128`, `app_text_field.dart:1-197` |
| `mobile-app/lib/features/auth/data/` | `auth_repository.dart:1-70` |
| `mobile-app/lib/features/auth/models/` | `customer.dart:1-86` |
| `mobile-app/lib/features/auth/presentation/screens/` | `forgot_password_screen.dart:1-148`, `login_screen.dart:1-230`, `splash_screen.dart:1-69` |
| `mobile-app/lib/features/home/data/` | `dashboard_repository.dart:1-21` |
| `mobile-app/lib/features/home/models/` | `dashboard.dart:1-293` |
| `mobile-app/lib/features/home/presentation/screens/` | `home_screen.dart:1-173` |
| `mobile-app/lib/features/home/presentation/widgets/` | `dashboard_sections.dart:1-535` |
| `mobile-app/lib/` | `main.dart:1-9` |
| `resources/views/account-settings/` | `index.blade.php` |
| `resources/views/account-settings/partials/` | `nav.blade.php`, `password-form.blade.php`, `profile-form.blade.php`, `workspace-form.blade.php` |
| `resources/views/admin/` | `dashboard.blade.php` |
| `resources/views/admin/demo-requests/` | `data-table.blade.php`, `index.blade.php` |
| `resources/views/admin/plans/` | `index.blade.php` |
| `resources/views/auth/` | `forgot.blade.php`, `layout.blade.php`, `login.blade.php`, `register.blade.php`, `reset.blade.php`, `verify-notice.blade.php` |
| `resources/views/components/cards/` | `form-fields.blade.php` |
| `resources/views/components/employee/` | `page-header.blade.php`, `product-mix-option.blade.php`, `product-mix-stat-card.blade.php`, `settings-shell.blade.php` |
| `resources/views/components/` | `file-upload.blade.php`, `gift-card.blade.php`, `pos-table.blade.php`, `reward-card.blade.php` |
| `resources/views/components/media/` | `dropzone.blade.php` |
| `resources/views/components/settings/` | `section-form.blade.php`, `tab.blade.php` |
| `resources/views/customer/` | `credits.blade.php`, `dashboard.blade.php`, `order-show.blade.php`, `orders.blade.php`, `reset.blade.php`, `vehicles.blade.php` |
| `resources/views/customer/partials/` | `navbar.blade.php`, `sidebar.blade.php` |
| `resources/views/emails/auth/` | `reset-password.blade.php`, `verify-email.blade.php` |
| `resources/views/emails/` | `layout.blade.php` |
| `resources/views/emails/orders/` | `shared.blade.php` |
| `resources/views/emails/tenants/` | `status-changed.blade.php` |
| `resources/views/employee/cards/` | `index.blade.php` |
| `resources/views/employee/cards/partials/` | `card-item.blade.php`, `create-modals.blade.php` |
| `resources/views/employee/` | `dashboard.blade.php`, `workspace.blade.php` |
| `resources/views/employee/invoices/` | `index.blade.php` |
| `resources/views/employee/invoices/partials/` | `filters.blade.php` |
| `resources/views/employee/order/` | `index.blade.php`, `new-order.blade.php`, `pdf.blade.php`, `print.blade.php`, `returns.blade.php`, `show.blade.php`, `sidebar-modal.blade.php` |
| `resources/views/employee/order/partials/` | `advanced-search.blade.php`, `catalog-card.blade.php`, `order-card-option.blade.php`, `sort-preference.blade.php`, `store-credit-card.blade.php` |
| `resources/views/employee/partials/` | `navbar.blade.php`, `preview-bottom-nav.blade.php`, `preview-operations.blade.php`, `preview-product-mix.blade.php`, `preview-sidebar.blade.php`, `preview-tiles-grid.blade.php`, `sidebar.blade.php` |
| `resources/views/employee/settings/` | `product-mix.blade.php` |
| `resources/views/errors/` | `401.blade.php`, `403.blade.php`, `404.blade.php`, `419.blade.php`, `429.blade.php`, `500.blade.php`, `503.blade.php`, `layout.blade.php` |
| `resources/views/layouts/` | `app.blade.php`, `customer-portal.blade.php`, `employee-portal.blade.php`, `employee.blade.php`, `public.blade.php` |
| `resources/views/layouts/partials/` | `account-menu-items.blade.php`, `brand-logo.blade.php`, `footer.blade.php`, `navbar.blade.php`, `pwa-head.blade.php`, `shop-brand.blade.php`, `sidebar.blade.php`, `theme-switcher.blade.php` |
| `resources/views/layouts/sections/menu/` | `settingsMenu.blade.php` |
| `resources/views/partials/` | `_shop-brand-tokens.blade.php`, `_theme-picker.blade.php`, `_theme-prepaint.blade.php`, `pos-listing-assets.blade.php`, `workspace-fullscreen-button.blade.php` |
| `resources/views/public/` | `home.blade.php` |
| `resources/views/reports/` | `index.blade.php` |
| `resources/views/shop/` | `data-table.blade.php`, `index.blade.php` |
| `resources/views/tenant/` | `dashboard.blade.php` |
| `resources/views/tenant/ecommerce/cards/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/categories/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/customers/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/customers/partials/` | `listing-page.blade.php`, `save-modal.blade.php` |
| `resources/views/tenant/ecommerce/discounts/group/` | `add-discount-modal.blade.php`, `index.blade.php` |
| `resources/views/tenant/ecommerce/discounts/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/product-types/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/products/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/products/partials/` | `table-and-modal.blade.php`, `toolbar-actions.blade.php` |
| `resources/views/tenant/ecommerce/service-categories/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/services/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/sub-categories/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/vehicles/` | `index.blade.php` |
| `resources/views/tenant/ecommerce/vehicles/partials/` | `listing-page.blade.php`, `save-modal.blade.php` |
| `resources/views/tenant/settings/layout/` | `settings-master.blade.php` |
| `resources/views/tenant/settings/partials/` | `shop-profile-branding.blade.php`, `shop-profile-general.blade.php`, `shop-profile-notifications.blade.php`, `shop-profile-operations.blade.php`, `shop-profile-order-invoice.blade.php`, `shop-profile-regional.blade.php` |
| `resources/views/tenant/settings/roles-permissions/` | `index.blade.php` |
| `resources/views/tenant/settings/shop-profile/` | `branding.blade.php`, `general.blade.php`, `notifications.blade.php`, `operations.blade.php`, `order-invoice.blade.php`, `regional.blade.php` |
| `resources/views/` | `welcome.blade.php` |
| `routes/` | `admin.php:1-37`, `api.php:1-64`, `auth.php:1-51`, `console.php:1-20`, `customer.php:1-35`, `employee.php:1-237`, `tenant.php:1-466`, `web.php:1-54` |
| `tests/Feature/Customer/` | `CustomerPortalCreditTest.php:1-429` |
| `tests/Feature/Employee/` | `CardStoreTest.php:1-128`, `OrderCartTest.php:1-115` |
| `tests/Feature/` | `ExampleTest.php:1-19`, `OrderReturnTotalTest.php:1-347` |
| `tests/Feature/Tenant/` | `CardSaveTest.php:1-196`, `OrderWorkspaceFullscreenTest.php:1-97`, `ProductSetupAndTypeSeedingTest.php:1-282`, `ReportsTest.php:1-205`, `ShopSettingsTest.php:1-164` |
| `tests/` | `TestCase.php:1-10` |
| `tests/Unit/` | `DiscountGroupCreditTest.php:1-51`, `ExampleTest.php:1-16` |
