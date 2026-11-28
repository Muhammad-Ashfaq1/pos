<?php

namespace App\Models\Concerns;

use App\Models\Tenant;
use App\Support\Tenancy\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

trait BelongsToTenant
{
    protected static function bootBelongsToTenant(): void
    {
        static::addGlobalScope('tenant', function (Builder $builder): void {
            $tenantId = static::resolveTenantId();

            if ($tenantId === null) {
                $builder->whereRaw('1 = 0');

                return;
            }
            $builder->where($builder->getModel()->qualifyColumn('tenant_id'), $tenantId);
        });

        static::saving(function (Model $model): void {
            $tenantId = static::resolveTenantId();
            abort_if($tenantId === null, 403);
            if ($model->exists) {
                abort_unless((string) $model->getRawOriginal('tenant_id') === (string) $tenantId, 403);
            }
            abort_if($model->tenant_id !== null && (string) $model->tenant_id !== (string) $tenantId, 403);
            $model->tenant_id = $tenantId;
        });

        static::deleting(function (Model $model): void {
            $tenantId = static::resolveTenantId();
            abort_unless($tenantId !== null && (string) $model->getRawOriginal('tenant_id') === (string) $tenantId, 403);
        });
    }

    public function newQueryForRestoration($ids)
    {
        return $this->newQuery()->whereKey($ids)->whereHas('tenant', fn ($query) => $query->where('status', 'approved'));
    }

    public function resolveRouteBindingQuery($query, $value, $field = null)
    {
        $query = parent::resolveRouteBindingQuery($query, $value, $field);

        $tenantId = static::resolveTenantId();

        if ($tenantId === null) {
            return $query->whereRaw('1 = 0');
        }

        return $query->where($this->qualifyColumn('tenant_id'), $tenantId);
    }

    public function scopeForTenant(Builder $query, string|int|null $tenantId = null): Builder
    {
        $tenantId = $tenantId ?? static::resolveTenantId();

        if ($tenantId === null) {
            return $query->whereRaw('1 = 0');
        }

        return $query
            ->withoutGlobalScope('tenant')
            ->where($this->qualifyColumn('tenant_id'), $tenantId);
    }

    public static function withoutTenantScope(): Builder
    {
        return static::withoutGlobalScope('tenant');
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    protected static function resolveTenantId(): string|int|null
    {
        return app(TenantContext::class)->id();
    }
}
