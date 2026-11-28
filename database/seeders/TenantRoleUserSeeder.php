<?php

namespace Database\Seeders;

use App\Models\Tenant;
use App\Models\User;
use App\Support\Permissions\PermissionSyncService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class TenantRoleUserSeeder extends Seeder
{
    private const ROLE_EMAIL_PREFIXES = [
        User::MANAGER => 'manager',
        User::CASHIER => 'cashier',
        User::TECHNICIAN => 'technician',
        User::INVENTORY_CLERK => 'inventory',
    ];

    private const EXCLUDED_EMAILS = [
        'alrukanalthaki@gmail.com',
    ];

    public function run(): void
    {
        DemoEnvironment::check();
        app(PermissionSyncService::class)->sync(syncTenantAdmins: false);

        $emailDomain = trim((string) env('SEED_EMAIL_DOMAIN', 'obtainsolutions.com'), '@');
        $password = DemoEnvironment::password();

        Tenant::query()
            ->whereNotIn('owner_email', self::EXCLUDED_EMAILS)
            ->orderBy('id')
            ->get()
            ->each(function (Tenant $tenant) use ($emailDomain, $password): void {
                foreach (self::ROLE_EMAIL_PREFIXES as $role => $emailPrefix) {
                    $email = sprintf('%s%d@%s', $emailPrefix, $tenant->id, $emailDomain);
                    $user = User::query()->firstOrNew(['email' => $email]);

                    $user->fill([
                        'name' => $user->name ?: $this->defaultName($tenant, $role),
                        'email' => $email,
                        'password' => $password,
                        'tenant_id' => $tenant->id,
                        'role' => $role,
                        'is_active' => true,
                        'email_verified_at' => now(),
                    ]);

                    $user->save();
                    $user->assignPrimaryRole($role, $tenant->id);
                }
            });
    }

    private function defaultName(Tenant $tenant, string $role): string
    {
        return sprintf(
            'Shop %d %s',
            $tenant->id,
            Str::of($role)->replace('_', ' ')->title()
        );
    }
}
