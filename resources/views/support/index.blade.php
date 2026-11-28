@extends('layouts.app')
@section('content')
<div class="card card-body">
    <h1>Support access</h1>
    @error('current_password') <p>{{ $message }}</p> @enderror
    @forelse ($sessions as $row)
        <section class="border-bottom py-3">
            <strong>{{ $row->reason }}</strong>
            <p>Shop #{{ $row->tenant_id }} · Operator #{{ $row->actor_id }} · {{ ucfirst($row->subject_type) }} #{{ $row->subject_id }}</p>
            @if ($row->revoked_at)
                <p>Closed {{ $row->revoked_at }}</p>
            @elseif (now()->gte($row->expires_at))
                <p>Expired {{ $row->expires_at }}</p>
            @else
                <p>{{ $row->started_at ? 'Active' : ($row->approved_by ? 'Approved' : 'Awaiting approval') }} until {{ $row->expires_at }}</p>
                @if (! $row->started_at && (($central && $row->approved_by) || (! $central && ! $row->approved_by && auth()->id() === (int) $row->subject_id)))
                    <form method="POST" action="{{ route($central ? 'support.activate' : 'support.approve', $row->id) }}">
                        @csrf
                        <label>Your password <input type="password" name="current_password" required autocomplete="current-password"></label>
                        <button class="btn btn-primary">{{ $central ? 'Start session' : 'Approve access' }}</button>
                    </form>
                @endif
                <form method="POST" action="{{ route('support.revoke', $row->id) }}">@csrf<button class="btn btn-outline-danger">Revoke</button></form>
            @endif
        </section>
    @empty
        <p>No support requests.</p>
    @endforelse
    {{ $sessions->links() }}
    <h2>Recent privileged activity</h2>
    <ul>@foreach ($events as $event)<li>{{ $event->created_at }} · Operator #{{ $event->actor_id }} · {{ $event->action }}</li>@endforeach</ul>
</div>
@endsection
