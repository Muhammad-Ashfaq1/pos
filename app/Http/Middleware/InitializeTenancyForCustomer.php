<?php

namespace App\Http\Middleware;

use App\Models\Customer;
use App\Support\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Initializes tenancy from the authenticated portal customer so the
 * BelongsToTenant global scope applies to every query in the request.
 * Mirrors InitializeTenancyFromAuthenticatedUser for the Sanctum-token API.
 */
class InitializeTenancyForCustomer
{
    public function __construct(
        private readonly TenantContext $tenantContext,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        // Resolves under both the Sanctum token guard (Flutter) and the
        // customer session guard (web portal).
        $customer = $request->user() ?? auth('customer')->user();

        if (! $customer instanceof Customer || empty($customer->tenant_id)) {
            return $request->expectsJson()
                ? response()->json(['message' => 'Unauthenticated.'], 401)
                : redirect()->route('login');
        }

        $customer = Customer::forTenant($customer->tenant_id)->find($customer->id);
        abort_unless($customer && $customer->portal_enabled, 403);
        $tenant = $customer->tenant()->first();

        if (! $tenant || ! $tenant->isAccessible() || ! $customer->portal_enabled) {
            return response()->json(['message' => 'Access unavailable.'], 403);
        }

        $request->attributes->set('currentTenant', $tenant);
        $this->tenantContext->initialize($tenant);

        try {
            return $next($request);
        } finally {
            $this->tenantContext->end();
        }
    }
}
