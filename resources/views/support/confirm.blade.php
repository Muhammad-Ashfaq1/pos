@extends('layouts.app')
@section('content')
<div class="card card-body">
    <h1>Request support access</h1>
    <p>Support access permits selected read-only views for 15 minutes. Central support requires shop owner approval.</p>
    <form method="POST" action="{{ url()->current() }}">
        @csrf
        <label for="reason">Reason for access (exclude customer details)</label>
        <input class="form-control" id="reason" name="reason" minlength="8" maxlength="300" required value="{{ old('reason') }}">
        <label for="current_password">Your current password</label>
        <input class="form-control" type="password" id="current_password" name="current_password" autocomplete="current-password" required>
        @error('reason') <p>{{ $message }}</p> @enderror
        @error('current_password') <p>{{ $message }}</p> @enderror
        <button class="btn btn-primary mt-3">Request access</button>
    </form>
</div>
@endsection
