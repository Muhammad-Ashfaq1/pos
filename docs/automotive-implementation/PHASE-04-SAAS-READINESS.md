# Phase 4 · saas readiness

| ID | Proposed touchpoints | Test obligation | Migration and rollback risk |
|---|---|---|---|
| B10 | deploy.yml, storage config, queue config, operational procedures | recorded restore drill, redacted logs, failed job and release sign-off | restoring DB alone loses media; rehearse compatible migrations and forward fixes |
| B12 | Plan, Tenant, SaveShopAction, access middleware, admin panel | time travel, retries, cancelled plan, export restore and deletion authorization | grandfather existing tenants under explicit mapping; no silent lockouts or deletions |
| B24 | sw.js, TenantContext, proposed locations, register outbox | partition, device theft, dual sale, transfer shortage | add single default location after owner confirmation; support queued old clients |
| B26 | proposed adapter, event inbox, tax and payment settings | sandbox contract, tampered/expired signature, delayed settlement, credit note | provider outages and key rotation; stop enrollment pending verified applicability |
