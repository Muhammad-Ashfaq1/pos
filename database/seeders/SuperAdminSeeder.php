<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use LogicException;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = trim((string) env('SUPER_ADMIN_EMAIL'));
        $password = (string) env('SUPER_ADMIN_PASSWORD');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 16) {
            throw new LogicException('Explicit privileged provisioning requires a valid email and a strong secret.');
        }

        DB::transaction(function () use ($email, $password): void {
            if (User::where('email', $email)->exists()) {
                throw new LogicException('Account already exists. Provisioning cannot modify an existing identity.');
            }

            $user = new User;
            $user->forceFill([
                'email' => $email,
                'name' => env('SUPER_ADMIN_NAME') ?: 'Administrator',
                'password' => $password,
                'tenant_id' => null,
                'role' => User::SUPER_ADMIN,
                'is_active' => true,
                'email_verified_at' => now(),
            ])->save();
            $user->assignPrimaryRole(User::SUPER_ADMIN);
        });
    }
}
