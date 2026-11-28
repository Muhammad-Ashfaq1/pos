<?php

use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\DemoRequestController;
use App\Http\Controllers\Admin\PlanController;
use App\Http\Controllers\Admin\TenantController;
use Illuminate\Support\Facades\Route;

Route::middleware(['web', 'auth', 'verified', 'active.user', 'central.user', 'super_admin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/dashboard', DashboardController::class)->name('dashboard');
        Route::get('/shops', [TenantController::class, 'index'])->name('shops.index');
        Route::get('/shops/{tenant}/edit', [TenantController::class, 'edit'])->name('shops.edit');
        Route::post('/shops/save', [TenantController::class, 'save'])->name('shops.save');

        Route::post('/shops/{tenant}/status/{action}', [TenantController::class, 'changeStatus'])->middleware('audit.privileged')->name('shops.status.change');

        Route::get('/shops/impersonate/{tenant}', fn () => view('support.confirm'))->name('shops.impersonate');
        Route::post('/shops/impersonate/{tenant}', [TenantController::class, 'impersonate'])->middleware('throttle:5,1')->name('shops.impersonate.start');

        Route::get('/plans', [PlanController::class, 'index'])->name('plans.index');
        Route::get('/plans/listing', [PlanController::class, 'listing'])->name('plans.listing');
        Route::post('/plans/save', [PlanController::class, 'save'])->name('plans.save');
        Route::delete('/plans/{plan}', [PlanController::class, 'destroy'])->name('plans.destroy');

        Route::get('/demo-requests', [DemoRequestController::class, 'index'])->name('demo-requests.index');
        Route::post('/demo-requests/{demoRequest}/status', [DemoRequestController::class, 'updateStatus'])->name('demo-requests.status');
        Route::delete('/demo-requests/{demoRequest}', [DemoRequestController::class, 'destroy'])->name('demo-requests.destroy');
    });

Route::post('/admin/impersonate/stop', [\App\Http\Controllers\SupportController::class, 'stop'])
    ->middleware('auth:web')->name('admin.impersonate.stop');
