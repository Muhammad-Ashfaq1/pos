# Phase 1 · security

| ID | Proposed touchpoints | Test obligation | Migration and rollback risk |
|---|---|---|---|
| B01 | routes/web.php, MailTestController, DatabaseSeeder | route inventory, fake mail count zero, clean bootstrap | existing credentials require a separate rotation and session revocation plan |
| B02 | TenantContext, BelongsToTenant, middleware, policies, ReportController | actor × resource matrix, worker reuse, two sessions | inventory privileged central reads before enforcing context; stage and compare counts |
| B30 | Admin/TenantController, RolesPermissionsController, PortalController | reason required, timeout, correct actor restoration, tenant audit view | existing sessions lack provenance and should expire under a controlled cutover |
| B33 | new-order.js, ImageController, ImageService, OrderController | literal-text UI assertion, file size/type, revoked access, log redaction | backfill media visibility explicitly, preserve public product photography where intended |
