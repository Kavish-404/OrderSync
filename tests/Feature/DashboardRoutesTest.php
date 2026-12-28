<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardRoutesTest extends TestCase
{
    use RefreshDatabase;

    public function test_spa_routes_render_react_shell(): void
    {
        $this->get('/')->assertOk()->assertSee('id="root"', false);
        $this->get('/login')->assertOk()->assertSee('id="root"', false);
        $this->get('/dashboard/customer')->assertOk()->assertSee('id="root"', false);
        $this->get('/dashboard/vendor')->assertOk()->assertSee('id="root"', false);
        $this->get('/dashboard/admin')->assertOk()->assertSee('id="root"', false);
    }

    public function test_admin_can_list_users_filtered_by_role(): void
    {
        $admin = User::factory()->create();
        $admin->role = 'admin';
        $admin->save();

        $customer = User::factory()->create(['name' => 'Alice Buyer']);
        $customer->role = 'customer';
        $customer->save();

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/users?role=customer')
            ->assertOk()
            ->assertJsonCount(1, 'users')
            ->assertJsonPath('users.0.name', 'Alice Buyer');

        Sanctum::actingAs($customer);
        $this->getJson('/api/admin/users')->assertForbidden();
    }
}

