<?php

use App\Exceptions\InvalidTenantStatusTransitionException;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureCentralUser;
use App\Http\Middleware\EnsureEmployeePanelAccess;
use App\Http\Middleware\EnsureImpersonatingSession;
use App\Http\Middleware\EnsureTenantIsApproved;
use App\Http\Middleware\InitializeAccountContext;
use App\Http\Middleware\InitializeTenancyForCustomer;
use App\Http\Middleware\InitializeTenancyFromAuthenticatedUser;
use App\Http\Middleware\IsSuperAdmin;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            Route::middleware('web')->group(base_path('routes/auth.php'));
            Route::middleware('web')->group(base_path('routes/admin.php'));
            Route::middleware('web')->group(base_path('routes/employee.php'));
            Route::middleware('web')->group(base_path('routes/tenant.php'));
            Route::middleware('web')->group(base_path('routes/customer.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prependToPriorityList(\Illuminate\Routing\Middleware\SubstituteBindings::class, InitializeTenancyFromAuthenticatedUser::class);
        $middleware->prependToPriorityList(\Illuminate\Routing\Middleware\SubstituteBindings::class, InitializeTenancyForCustomer::class);
        $middleware->web(append: [\App\Http\Middleware\BoundSupportSession::class]);
        $middleware->prependToPriorityList(\Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests::class, \App\Http\Middleware\BoundSupportSession::class);
        $middleware->alias([
            'active.user' => EnsureActiveUser::class,
            'audit.privileged' => \App\Http\Middleware\AuditPrivilegedAction::class,
            'central.user' => EnsureCentralUser::class,
            'employee.panel' => EnsureEmployeePanelAccess::class,
            'impersonating' => EnsureImpersonatingSession::class,
            'permission' => PermissionMiddleware::class,
            'role' => RoleMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
            'super_admin' => IsSuperAdmin::class,
            'tenant.init' => InitializeTenancyFromAuthenticatedUser::class,
            'tenant.approved' => EnsureTenantIsApproved::class,
            'customer.tenant.init' => InitializeTenancyForCustomer::class,
            'account.context' => InitializeAccountContext::class,
            'verified' => \App\Http\Middleware\EnsureEmailIsVerified::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $error) {
            $reference = (string) \Illuminate\Support\Str::uuid();
            request()->attributes->set('error_reference', $reference);
            logger()->error('Application request failed.', ['reference' => $reference, 'type' => $error::class]);
            return false;
        });
        $exceptions->respond(function ($response) {
            if ($response->getStatusCode() < 500) {
                return $response;
            }
            $reference = request()->attributes->get('error_reference') ?? (string) \Illuminate\Support\Str::uuid();
            $message = 'Unable to complete this request.';
            return request()->expectsJson()
                ? response()->json(['message' => $message, 'reference' => $reference], $response->getStatusCode(), ['X-Request-ID' => $reference])
                : response($message.' Reference: '.$reference, $response->getStatusCode(), ['Content-Type' => 'text/plain', 'X-Request-ID' => $reference]);
        });
        $exceptions->render(function (InvalidTenantStatusTransitionException $exception, $request) {
            if ($request->expectsJson()) {
                return response()->json([
                    'message' => $exception->getMessage(),
                ], 422);
            }

            return back()->with('error', $exception->getMessage());
        });
    })->create();
