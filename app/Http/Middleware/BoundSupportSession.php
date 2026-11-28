<?php

namespace App\Http\Middleware;

use App\Models\Customer;
use App\Models\Tenant;
use App\Models\User;
use App\Services\SupportAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class BoundSupportSession
{
    public function __construct(private readonly SupportAccess $access) {}

    public function handle(Request $request, Closure $next): Response
    {
        $session = $request->session();
        $id = $session->get('support_session_id');
        if (! $id) {
            if ($session->has('impersonator_id')) {
                $session->invalidate();
                $session->regenerateToken();
                return redirect()->route('login');
            }
            return $next($request);
        }

        $actor = Auth::guard('web')->user();
        $row = DB::table('support_sessions')->where('id', $id)->first();
        $valid = $actor instanceof User && $actor->is_active && $actor->hasVerifiedEmail() && $row
            && (int) $row->actor_id === $actor->id && $row->started_at && $row->approved_by
            && $this->access->current($row) && Tenant::find($row->tenant_id)?->isAccessible()
            && ($actor->isSuperAdmin() || ($actor->role === User::TENANT_ADMIN && (int) $actor->tenant_id === (int) $row->tenant_id));
        if ($valid && $request->routeIs('admin.impersonate.stop')) {
            return $next($request);
        }
        if (! $valid) {
            if ($row && $actor && (int) $row->actor_id === $actor->id) {
                DB::transaction(function () use ($row, $actor) {
                    if (DB::table('support_sessions')->where('id', $row->id)->whereNull('revoked_at')->update(['revoked_at' => now()])) {
                        $this->access->record($row, $actor->id, 'support.invalidated');
                    }
                });
            }
            $session->forget(['support_session_id','impersonator_id','impersonating_customer','customer_api_token']);
            $session->regenerate();
            return redirect()->route('support.index');
        }

        // Positive list. New routes, writes, downloads and token issuance require explicit review.
        $customer = $row->subject_type === 'customer';
        $allowed = $customer
            ? ['customer.dashboard','customer.orders','customer.orders.show','customer.vehicles','customer.credits','customer.preview.*']
            : ['tenant.dashboard','employee.dashboard','employee.dashboard.product-mix'];
        if (! $request->isMethod('get') || ! $request->routeIs(...$allowed)) {
            $this->access->record($row, $actor->id, 'support.denied');
            abort(403);
        }
        $subject = $customer ? Customer::withoutTenantScope()->where('portal_enabled', true)
            : User::where('is_active', true);
        $subject = $subject->where('tenant_id', $row->tenant_id)->findOrFail($row->subject_id);
        if (! $customer) {
            abort_unless($actor->isSuperAdmin() ? $subject->role === User::TENANT_ADMIN : $subject->isEmployee() && ! $subject->isTenantAdmin(), 403);
        }
        $this->access->record($row, $actor->id, $request->route()->getName());
        $guard = Auth::guard($customer ? 'customer' : 'web');
        $guard->setUser($subject);
        try {
            return $next($request);
        } finally {
            $guard->forgetUser();
            Auth::guard('web')->setUser($actor);
            Auth::shouldUse('web');
        }
    }
}
