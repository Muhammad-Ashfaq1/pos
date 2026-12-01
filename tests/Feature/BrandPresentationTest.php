<?php

namespace Tests\Feature;

use App\Enums\TenantStatus;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class BrandPresentationTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_branding_is_independent_of_the_runtime_name(): void
    {
        config(['app.name' => 'Example installation']);

        $this->get(route('login'))->assertOk()
            ->assertSee('Login - Motorziq')->assertSee('motorziq-horizontal-light.svg')
            ->assertSee(route('login.submit'))->assertSee('name="_token"', false);
        $this->get(route('register'))->assertOk()
            ->assertSee('Register your shop')->assertSee(route('register.store'));
        $this->get('/missing-brand-fixture')->assertNotFound()->assertSee('Motorziq');
        $this->assertSame('Example installation', config('app.name'));
    }

    public function test_the_staff_fallback_respects_the_merchant_and_the_customer_shell(): void
    {
        $shop = new Tenant(['name' => 'AutoServe Cedar Garage', 'logo' => 'fixture/cedar.svg',
            'settings' => ['branding' => ['primary_color' => '#21664D', 'tagline' => 'Parts and service']]]);
        $view = 'layouts.partials.shop-brand';
        $args = ['shopTenant' => $shop, 'staffBranding' => true, 'showTagline' => true];

        $this->view($view, $args)->assertSee('AutoServe Cedar Garage')->assertSee('/storage/fixture/cedar.svg')
            ->assertSee('#21664D')->assertSee('Parts and service')->assertDontSee('motorziq.svg');
        $shop->logo = null;
        $this->view($view, $args)->assertSee('AutoServe Cedar Garage')->assertSee('motorziq.svg')
            ->assertSee('motorziq-dark.svg')->assertSee('Parts and service');
        $this->view($view, ['shopTenant' => $shop])->assertSee('asGear')->assertDontSee('motorziq.svg');
    }

    public static function blockedStatuses(): array
    {
        return [[TenantStatus::Pending], [TenantStatus::Rejected], [TenantStatus::Suspended]];
    }

    #[DataProvider('blockedStatuses')]
    public function test_account_status_uses_the_branded_login_and_existing_warning(TenantStatus $status): void
    {
        $tenant = Tenant::create(['name' => 'Example shop', 'shop_name' => 'Example shop', 'owner_name' => 'Example owner', 'slug' => 'example',
            'email' => 'shop@example.test', 'status' => $status]);
        $owner = User::factory()->create(['tenant_id' => $tenant->id]);
        $response = $this->post(route('login.submit'), ['email' => $owner->email, 'password' => 'password']);

        $response->assertRedirect(route('login'))->assertSessionHas('warning', $status->loginBlockedMessage());
        $this->assertGuest();
        $this->withCookie(config('session.cookie'), $response->getCookie(config('session.cookie'))->getValue())
            ->get(route('login'))->assertOk()->assertSee('Welcome to Motorziq')->assertSee('window.sessionMessages.warning');
    }
}
