<?php

namespace App\Support;

use App\Support\Tenancy\TenantContext;
use Illuminate\Auth\EloquentUserProvider;
use Illuminate\Contracts\Auth\Authenticatable;

class PortalIdentityProvider extends EloquentUserProvider
{
    protected function newModelQuery($model = null)
    {
        return parent::newModelQuery($model)->withoutGlobalScope('tenant')
            ->where('portal_enabled', true)
            ->whereHas('tenant', fn ($shops) => $shops->where('status', 'approved'));
    }

    public function updateRememberToken(Authenticatable $user, #[\SensitiveParameter] $token)
    {
        app(TenantContext::class)->run($user->tenant, fn () => parent::updateRememberToken($user, $token));
    }

    public function rehashPasswordIfRequired(Authenticatable $user, #[\SensitiveParameter] array $credentials, bool $force = false)
    {
        app(TenantContext::class)->run($user->tenant, fn () => parent::rehashPasswordIfRequired($user, $credentials, $force));
    }
}
