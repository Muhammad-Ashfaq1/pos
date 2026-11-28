<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class SupportAccess
{
    public function start(Request $request, User|Customer $subject): RedirectResponse
    {
        $actor = $request->user();
        $tenant = Tenant::findOrFail($subject->tenant_id);
        abort_unless($actor instanceof User && $actor->is_active && $actor->hasVerifiedEmail()
            && $tenant->isAccessible() && ! $request->session()->has('support_session_id'), 403);
        $central = $actor->isSuperAdmin();
        abort_unless($central || ($actor->role === User::TENANT_ADMIN && (int) $actor->tenant_id === (int) $tenant->id), 403);
        $customer = $subject instanceof Customer;
        if ($customer) {
            abort_unless(! $central && $subject->hasPortalAccess(), 403);
        } else {
            abort_unless($subject->is_active && $subject->id !== $actor->id
                && ($central ? $subject->isTenantAdmin() : $subject->isEmployee() && ! $subject->isTenantAdmin()), 403);
        }
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:8', 'max:300'],
            'current_password' => ['required', 'current_password:web'],
        ]);
        $session = DB::transaction(function () use ($tenant, $actor, $subject, $central, $customer, $data) {
            $row = (object) [
                'id' => (string) Str::uuid(), 'tenant_id' => $tenant->id, 'actor_id' => $actor->id,
                'subject_type' => $customer ? 'customer' : 'user', 'subject_id' => $subject->id,
                'reason' => $data['reason'], 'approved_by' => $central ? null : $actor->id,
                'created_at' => now(), 'started_at' => $central ? null : now(),
                'expires_at' => now()->addMinutes($central ? 30 : 15), 'revoked_at' => null,
            ];
            DB::table('support_sessions')->insert((array) $row);
            $this->record($row, $actor->id, $central ? 'support.requested' : 'support.started');

            return $row;
        });
        if ($central) {
            return redirect()->route('support.index')->with('info', 'The shop owner must approve this request.');
        }

        return $this->attach($request, $session);
    }

    public function activate(Request $request, string $id): RedirectResponse
    {
        $request->validate(['current_password' => ['required', 'current_password:web']]);
        $session = DB::transaction(function () use ($request, $id) {
            $row = DB::table('support_sessions')->where('id', $id)->lockForUpdate()->first();
            abort_unless($row && (int) $row->actor_id === $request->user()->id && $request->user()->isSuperAdmin()
                && $row->approved_by && ! $row->started_at && $this->current($row), 403);
            DB::table('support_sessions')->where('id', $id)->update(['started_at' => now(), 'expires_at' => now()->addMinutes(15)]);
            $this->record($row, $request->user()->id, 'support.started');

            return $row;
        });

        return $this->attach($request, $session);
    }

    private function attach(Request $request, object $row): RedirectResponse
    {
        $request->session()->forget('customer_api_token');
        $request->session()->regenerate();
        $request->session()->put(['support_session_id' => $row->id, 'impersonator_id' => $row->actor_id,
            'impersonating_customer' => $row->subject_type === 'customer']);
        $route = $row->subject_type === 'customer' ? 'customer.dashboard'
            : ((int) $row->actor_id === (int) $row->approved_by ? 'employee.dashboard' : 'tenant.dashboard');

        return redirect()->route($route);
    }

    public function current(object $row): bool
    {
        return ! $row->revoked_at && Carbon::parse($row->expires_at)->isFuture();
    }

    public function record(object $row, int $actor, string $action): void
    {
        DB::table('privileged_audit_events')->insert([
            'support_session_id' => $row->id, 'actor_id' => $actor, 'tenant_id' => $row->tenant_id,
            'subject_type' => $row->subject_type, 'subject_id' => $row->subject_id,
            'action' => $action, 'created_at' => now(),
        ]);
    }
}
