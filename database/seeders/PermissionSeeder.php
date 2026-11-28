<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            'dashboard.view',
            'tenant.approvals.manage',
            'tenant.impersonate',
            'users.view',
            'users.create',
            'users.update',
            'users.delete',
            'roles.view',
            'roles.manage',
            'category.view',
            'category.create',
            'category.update',
            'category.delete',
            'subcategory.view',
            'subcategory.create',
            'subcategory.update',
            'subcategory.delete',
            'product-type.view',
            'product-type.create',
            'product-type.update',
            'product-type.delete',
            'product.view',
            'product.create',
            'product.update',
            'product.delete',
            'product.adjust_stock',
            'products.view',
            'products.manage',
            'service.view',
            'service.create',
            'service.update',
            'service.delete',
            'service-category.view',
            'service-category.create',
            'service-category.update',
            'service-category.delete',
            'services.view',
            'services.manage',
            'inventory.view',
            'inventory.manage',
            'pos.bill',
            'orders.view',
            'orders.create',
            'returns.view',
            'discount.manage',
            'discount.apply_bill',
            'discount.apply_item',
            'discounts.manage',
            'discount-group.view',
            'discount-group.manage',
            'cards.view',
            'cards.create',
            'cards.update',
            'cards.delete',
            'cards.manage',
            'refunds.manage',
            'customer.view',
            'customer.create',
            'customer.update',
            'customer.delete',
            'customers.view',
            'customers.manage',
            'vehicle.view',
            'vehicle.create',
            'vehicle.update',
            'vehicle.delete',
            'vehicles.view',
            'vehicles.manage',
            'reminders.manage',
            'reports.view',
            'reports.export',
            'orders.share',
            'audit-logs.view',
            'settings.manage',
        ];

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }
    }
}
