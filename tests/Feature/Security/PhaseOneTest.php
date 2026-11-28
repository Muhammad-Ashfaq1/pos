<?php

namespace Tests\Feature\Security;

use App\Models\Customer;
use App\Models\Tenant;
use App\Models\User;
use App\Support\AccountSettings;
use App\Support\Currency;
use App\Support\Permissions\PermissionTeamScope;
use App\Support\Tenancy\TenantContext;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoSeeder;
use Database\Seeders\SuperAdminSeeder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class PhaseOneTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $name, string $currency = 'USD'): Tenant
    {
        return Tenant::create([
            'name' => $name, 'slug' => $name, 'shop_name' => $name, 'owner_name' => 'Owner',
            'owner_email' => $name.'@example.test', 'email' => $name.'@example.test',
            'business_name' => $name, 'status' => 'approved', 'settings' => ['regional' => ['currency' => $currency]],
        ]);
    }

    private function customer(Tenant $shop): Customer
    {
        return app(TenantContext::class)->run($shop, fn () => Customer::forceCreate([
            'name' => 'Portal Member', 'email' => 'portal@example.test', 'portal_enabled' => true,
            'customer_type' => Customer::TYPE_REGISTERED, 'password' => Str::random(32),
        ]));
    }

    private function staff(?Tenant $shop, string $role, ?string $password = null): User
    {
        return User::factory()->create(['tenant_id' => $shop?->id, 'role' => $role,
            'is_active' => true, 'password' => $password ?? Str::random(32)]);
    }

    public function test_production_bootstrap_has_no_accounts_or_diagnostic_mail(): void
    {
        Mail::fake();
        $this->app->detectEnvironment(fn () => 'production');
        $this->artisan('db:seed', ['--force' => true])->assertSuccessful();
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('tenants', 0);
        $this->get('/test-email/smtp')->assertNotFound();
        Mail::assertNothingOutgoing();
        foreach ([SuperAdminSeeder::class, DemoSeeder::class] as $class) {
            try {
                app($class)->run();
                $this->fail('Provisioning precondition was ignored.');
            } catch (\LogicException) {
                $this->assertDatabaseCount('users', 0);
            }
        }
    }

    public function test_tenant_queries_bindings_and_queue_restoration_require_matching_scope(): void
    {
        $a = $this->shop('first');
        $b = $this->shop('second', 'EUR');
        $one = $this->customer($a);
        $two = $this->customer($b);
        $context = app(TenantContext::class);
        $this->assertNull(Customer::find($one->id));
        $this->assertNull((new Customer)->resolveRouteBinding($one->id));
        $this->assertFalse($two->newQueryForRestoration($two->id)->exists());
        $context->run($a, function () use ($context, $one, $two, $b) {
            $this->assertTrue($one->is(Customer::sole()));
            $this->assertNull((new Customer)->resolveRouteBinding($two->id));
            $this->assertSame('$', Currency::symbol());
            $context->run($b, function () use ($two) {
                $this->assertTrue($two->is(Customer::sole()));
                $this->assertSame('€', Currency::symbol());
            });
            $this->assertTrue($one->is(Customer::sole()));
        });
        $this->assertNull($context->id());
        $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);
        $one->update(['name' => 'Changed']);
    }

    public function test_reused_database_queue_worker_processes_two_shops_and_a_central_job(): void
    {
        InspectScopeJob::$seen = [];
        foreach (['east', 'west'] as $name) {
            $shop = $this->shop($name);
            $this->customer($shop);
            app(TenantContext::class)->run($shop, fn () => Queue::connection('database')->push(new InspectScopeJob));
        }
        Queue::connection('database')->push(new InspectScopeJob);
        $this->artisan('queue:work', ['connection' => 'database', '--stop-when-empty' => true, '--sleep' => 0, '--tries' => 1])->assertSuccessful();
        $this->assertSame([['east', 1], ['west', 1], [null, 0]], InspectScopeJob::$seen);
        $this->assertNull(tenant());
    }

    public function test_suspension_blocks_an_existing_customer_token_and_staff_session(): void
    {
        $shop = $this->shop('active');
        $member = $this->customer($shop);
        $headers = ['Authorization' => 'Bearer '.$member->createToken('mobile')->plainTextToken];
        $this->getJson('/api/v1/customer/me', $headers)->assertOk();
        $shop->update(['status' => 'suspended']);
        Auth::forgetGuards();
        $this->getJson('/api/v1/customer/me', $headers)->assertForbidden();
        $user = $this->staff($shop, User::TENANT_ADMIN);
        $this->actingAs($user, 'web')->get(route('tenant.dashboard'))->assertRedirect(route('login'));
        $this->assertGuest('web');
    }

    public function test_reports_refunds_sharing_and_role_updates_enforce_explicit_grants(): void
    {
        $a = $this->shop('role-a');
        $b = $this->shop('role-b');
        $cashier = $this->staff($a, User::CASHIER);
        $this->seed(DatabaseSeeder::class);
        $cashier->assignPrimaryRole(User::CASHIER, $a->id);
        $foreign = PermissionTeamScope::for($b->id, fn () => Role::create(['name' => 'auditor', 'guard_name' => 'web']));
        $this->actingAs($cashier)->get(route('tenant.reports.export', 'sales'))->assertForbidden();
        $this->postJson(route('tenant.settings.roles-permissions.roles.save'), ['id' => $foreign->id, 'name' => 'reader'])->assertForbidden();
        PermissionTeamScope::for($a->id, function () use ($cashier) {
            $this->assertFalse($cashier->can('refunds.manage'));
            $this->assertFalse($cashier->can('orders.share'));
        });
        $owner = $this->staff($a, User::TENANT_ADMIN);
        $owner->assignPrimaryRole(User::TENANT_ADMIN, $a->id);
        $this->actingAs($owner)->postJson(route('tenant.settings.roles-permissions.roles.save'),
            ['id' => $foreign->id, 'name' => 'reader'])->assertNotFound();
        $this->assertSame('auditor', $foreign->fresh()->name);
    }

    public function test_support_requires_approval_and_reauthentication_and_restores_original_actor(): void
    {
        $shop = $this->shop('support');
        $secret = Str::random(24);
        $owner = $this->staff($shop, User::TENANT_ADMIN, $secret);
        $agent = $this->staff(null, User::SUPER_ADMIN, $secret);
        $start = route('admin.shops.impersonate', $shop);
        $this->actingAs($agent)->get($start)->assertOk();
        $this->assertDatabaseCount('support_sessions', 0);
        $this->post($start, ['reason' => 'Investigate missing totals', 'current_password' => 'incorrect'])->assertSessionHasErrors('current_password');
        $this->post($start, ['reason' => 'Investigate missing totals', 'current_password' => $secret])->assertRedirect(route('support.index'));
        $id = DB::table('support_sessions')->sole()->id;
        $this->post(route('support.activate', $id), ['current_password' => $secret])->assertForbidden();
        $this->actingAs($owner)->post(route('support.approve', $id), ['current_password' => $secret])->assertRedirect(route('support.index'));
        $this->actingAs($agent)->post(route('support.activate', $id), ['current_password' => $secret])->assertRedirect(route('tenant.dashboard'));
        $this->get(route('tenant.dashboard'))->assertOk();
        $this->assertAuthenticatedAs($agent);
        $this->get(route('tenant.reports.export', 'sales'))->assertForbidden();
        $this->post(route('account.password.update'))->assertForbidden();
        $this->post(route('admin.impersonate.stop'))->assertRedirect(route('support.index'))->assertSessionMissing('support_session_id');
        $this->assertAuthenticatedAs($agent);
        $this->assertDatabaseHas('privileged_audit_events', ['actor_id' => $agent->id, 'subject_id' => $owner->id, 'action' => 'support.stopped']);
        $this->expectException(QueryException::class);
        DB::table('privileged_audit_events')->where('support_session_id', $id)->delete();
    }

    public function test_customer_support_preview_is_session_only_and_honours_expiry_and_revocation(): void
    {
        $shop = $this->shop('portal');
        $member = $this->customer($shop);
        $secret = Str::random(24);
        $owner = $this->staff($shop, User::TENANT_ADMIN, $secret);
        $this->seed(DatabaseSeeder::class);
        $owner->assignPrimaryRole(User::TENANT_ADMIN, $shop->id);
        $start = route('tenant.ecommerce.customers.impersonate-portal', $member);
        $this->actingAs($owner)->post($start, ['reason' => 'Review portal access', 'current_password' => $secret])->assertRedirect(route('customer.dashboard'));
        $this->getJson(route('customer.preview.me'))->assertOk()->assertJsonPath('data.id', $member->id);
        $this->getJson(route('customer.api-token'))->assertForbidden();
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->travel(16)->minutes();
        $this->get(route('customer.dashboard'))->assertRedirect(route('support.index'))->assertSessionMissing('support_session_id');
        $this->post($start, ['reason' => 'Review portal access', 'current_password' => $secret])->assertRedirect(route('customer.dashboard'));
        $id = session('support_session_id');
        // The owner revokes from another authenticated browser.
        $this->app['session.store']->forget(['support_session_id', 'impersonator_id', 'impersonating_customer']);
        $this->post(route('support.revoke', $id))->assertRedirect(route('support.index'));
        $this->withSession(['support_session_id' => $id])->get(route('customer.dashboard'))->assertRedirect(route('support.index'));
        $this->assertAuthenticatedAs($owner);
    }

    public function test_private_avatar_has_current_owner_authorization_and_validates_uploads(): void
    {
        Storage::fake('account-media');
        Storage::fake('public');
        $shop = $this->shop('photos');
        $owner = $this->staff($shop, User::TENANT_ADMIN);
        $other = $this->staff($shop, User::CASHIER);
        $this->get(route('account.avatar'))->assertRedirect(route('login'));
        $this->actingAs($owner)->post(route('account.profile.update'), ['first_name' => 'Shop', 'last_name' => 'Owner',
            'avatar' => UploadedFile::fake()->create('notes.txt', 10, 'text/plain')])->assertSessionHasErrors('avatar');
        $this->post(route('account.profile.update'), ['first_name' => 'Shop', 'last_name' => 'Owner',
            'avatar' => UploadedFile::fake()->image('avatar.png')])->assertSessionHasNoErrors();
        $path = $owner->fresh()->avatar;
        Storage::disk('account-media')->assertExists($path);
        Storage::disk('public')->assertMissing($path);
        $this->get(route('account.avatar'))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $other->forceFill(['avatar' => $path])->save();
        $this->actingAs($other)->get(route('account.avatar'))->assertNotFound();
        $shop->update(['status' => 'suspended']);
        $this->actingAs($owner)->get(route('account.avatar'))->assertRedirect(route('login'));
    }

    public function test_unexpected_json_errors_have_a_reference_and_redacted_logs(): void
    {
        $detail = 'synthetic provider detail '.Str::uuid();
        Route::get('/test-failure', fn () => throw new \RuntimeException($detail));
        $response = $this->getJson('/test-failure')->assertStatus(500)->assertDontSee($detail);
        $reference = $response->json('reference');
        $this->assertTrue(Str::isUuid($reference));
        $response->assertHeader('X-Request-ID', $reference);
        $log = file_get_contents(config('logging.channels.single.path'));
        $this->assertStringContainsString($reference, $log);
        $this->assertStringNotContainsString($detail, $log);
    }
}

class InspectScopeJob implements ShouldQueue
{
    public static array $seen = [];

    public function handle(): void
    {
        self::$seen[] = [tenant()?->slug, Customer::count()];
    }
}
