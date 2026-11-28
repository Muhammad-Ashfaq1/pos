<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use App\Models\User;
use App\Services\SupportAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

final class SupportController
{
    public function __construct(private readonly SupportAccess $access) {}

    private function operator(Request $request): User
    {
        $actor = $request->user('web');
        abort_unless($actor instanceof User && $actor->is_active && $actor->hasVerifiedEmail(), 403);
        abort_unless($actor->isSuperAdmin() || ($actor->role === User::TENANT_ADMIN
            && Tenant::find($actor->tenant_id)?->isAccessible()), 403);
        return $actor;
    }

    public function index(Request $request): View
    {
        $actor = $this->operator($request);
        $field = $actor->isSuperAdmin() ? 'actor_id' : 'tenant_id';
        $id = $actor->isSuperAdmin() ? $actor->id : $actor->tenant_id;
        return view('support.index', [
            'central' => $actor->isSuperAdmin(),
            'sessions' => DB::table('support_sessions')->where($field, $id)->latest()->paginate(20),
            'events' => DB::table('privileged_audit_events')->where($field, $id)->latest('id')->limit(50)->get(),
        ]);
    }

    public function activate(Request $request, string $id): RedirectResponse
    {
        $this->operator($request);
        return $this->access->activate($request, $id);
    }

    public function approve(Request $request, string $id): RedirectResponse
    {
        $actor = $this->operator($request);
        $request->validate(['current_password' => ['required', 'current_password:web']]);
        DB::transaction(function () use ($actor, $id) {
            $row = DB::table('support_sessions')->where('id', $id)->lockForUpdate()->firstOrFail();
            abort_unless($actor->role === User::TENANT_ADMIN && (int) $row->tenant_id === (int) $actor->tenant_id
                && $row->subject_type === 'user' && $actor->id === (int) $row->subject_id
                && ! $row->approved_by && $this->access->current($row), 403);
            DB::table('support_sessions')->where('id', $id)->update(['approved_by' => $actor->id]);
            $this->access->record($row, $actor->id, 'support.approved');
        });
        return redirect()->route('support.index');
    }

    public function revoke(Request $request, string $id): RedirectResponse
    {
        $actor = $this->operator($request);
        $this->close($actor, $id, 'support.revoked');
        return redirect()->route('support.index');
    }

    public function stop(Request $request): RedirectResponse
    {
        $this->close($this->operator($request), (string) $request->session()->get('support_session_id'), 'support.stopped');
        $request->session()->forget(['support_session_id', 'impersonator_id', 'impersonating_customer', 'customer_api_token']);
        $request->session()->regenerate();
        return redirect()->route('support.index');
    }

    private function close(User $actor, string $id, string $event): void
    {
        DB::transaction(function () use ($actor, $id, $event) {
            $row = DB::table('support_sessions')->where('id', $id)->lockForUpdate()->firstOrFail();
            abort_unless($actor->id === (int) $row->actor_id || ($actor->role === User::TENANT_ADMIN
                && (int) $row->tenant_id === (int) $actor->tenant_id), 403);
            if (! $row->revoked_at) {
                DB::table('support_sessions')->where('id', $id)->update(['revoked_at' => now()]);
                $this->access->record($row, $actor->id, $event);
            }
        });
    }
}
