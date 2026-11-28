<?php

namespace App\Support\Tenancy;

use App\Models\Tenant;
use App\Models\User;

class TenantContext
{
    public function current(): ?Tenant
    {
        return tenant();
    }

    public function run(Tenant $tenant, callable $action): mixed
    {
        $previous = $this->current();
        $this->initialize($tenant);
        try {
            return $action();
        } finally {
            if ($previous) {
                $this->initialize($previous);
            } else {
                $this->end();
            }
        }
    }

    public function id(): ?int
    {
        return $this->current()?->getKey();
    }

    public function initialize(Tenant|int $tenant): Tenant
    {
        if (! $tenant instanceof Tenant) {
            $tenant = Tenant::query()->findOrFail($tenant);
        }

        tenancy()->initialize($tenant);

        return $tenant;
    }

    public function fromUser(?User $user): ?Tenant
    {
        if (! $user?->tenant_id) {
            return null;
        }

        return $user->tenant()->first();
    }

    public function end(): void
    {
        if (function_exists('tenancy') && tenancy()->initialized) {
            tenancy()->end();
        }
    }
}
