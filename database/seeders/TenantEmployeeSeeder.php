<?php

namespace Database\Seeders;

use App\Models\Tenant;
use App\Models\User;
use App\Support\Permissions\PermissionSyncService;
use Illuminate\Database\Seeder;

class TenantEmployeeSeeder extends Seeder
{
    private const EMPLOYEES_PER_SHOP = 9;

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
                for ($employeeNumber = 1; $employeeNumber <= self::EMPLOYEES_PER_SHOP; $employeeNumber++) {
                    $email = sprintf('employee%d%d@%s', $tenant->id, $employeeNumber, $emailDomain);

                    $user = User::query()->firstOrNew(['email' => $email]);

                    $user->fill([
                        'name' => $user->name ?: sprintf('Shop %d Employee %d', $tenant->id, $employeeNumber),
                        'email' => $email,
                        'password' => $password,
                        'tenant_id' => $tenant->id,
                        'role' => User::EMPLOYEE,
                        'is_active' => true,
                        'email_verified_at' => now(),
                    ]);

                    $user->save();
                    $user->assignPrimaryRole(User::EMPLOYEE, $tenant->id);
                }
            });
    }
}
