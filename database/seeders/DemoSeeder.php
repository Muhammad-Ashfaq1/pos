<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        DemoEnvironment::check();
        $this->call([
            DatabaseSeeder::class,
            ApprovedShopSeeder::class,
            TenantEmployeeSeeder::class,
            TenantRoleUserSeeder::class,
            TenantCatalogSeeder::class,
            CustomerPortalDemoSeeder::class,
            SalesDocumentsDemoSeeder::class,
            DashboardDemoSeeder::class,
        ]);
    }
}
