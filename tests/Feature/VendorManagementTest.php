<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VendorManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }

    public function test_admin_can_create_vendor_and_promote_user_role(): void
    {
        $admin = $this->createUserWithRole('admin');
        $customer = $this->createUserWithRole('customer');

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/admin/vendors', [
            'user_id' => $customer->id,
            'business_name' => 'Acme Supply',
            'commission_rate' => 15.5,
        ]);

        $response->assertCreated()
            ->assertJsonPath('vendor.business_name', 'Acme Supply')
            ->assertJsonPath('vendor.commission_rate', '15.50')
            ->assertJsonPath('vendor.user.role', 'vendor');

        $this->assertDatabaseHas('users', [
            'id' => $customer->id,
            'role' => 'vendor',
        ]);
        $this->assertDatabaseHas('vendors', [
            'user_id' => $customer->id,
            'business_name' => 'Acme Supply',
            'is_active' => true,
        ]);
    }

    public function test_admin_cannot_convert_admin_user_into_vendor(): void
    {
        $admin = $this->createUserWithRole('admin');
        $otherAdmin = $this->createUserWithRole('admin');

        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/vendors', [
            'user_id' => $otherAdmin->id,
            'business_name' => 'Invalid Vendor',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('user_id');
    }

    public function test_non_admin_cannot_access_admin_vendor_endpoints(): void
    {
        $customer = $this->createUserWithRole('customer');
        $vendorUser = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $vendorUser->id,
            'business_name' => 'Existing Shop',
        ]);

        Sanctum::actingAs($customer);
        $this->getJson('/api/admin/vendors')->assertForbidden();
        $this->postJson('/api/admin/vendors', [
            'user_id' => $customer->id,
            'business_name' => 'Blocked Shop',
        ])->assertForbidden();

        Sanctum::actingAs($vendorUser);
        $this->getJson('/api/admin/vendors')->assertForbidden();
        $this->patchJson("/api/admin/vendors/{$vendor->id}", [
            'commission_rate' => 1.00,
        ])->assertForbidden();
    }

    public function test_admin_can_list_view_and_update_vendor(): void
    {
        $admin = $this->createUserWithRole('admin');
        $vendorUser = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $vendorUser->id,
            'business_name' => 'Old Name',
            'commission_rate' => 10.00,
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/vendors')
            ->assertOk()
            ->assertJsonPath('total', 1);

        $this->getJson("/api/admin/vendors/{$vendor->id}")
            ->assertOk()
            ->assertJsonPath('vendor.id', $vendor->id);

        $this->patchJson("/api/admin/vendors/{$vendor->id}", [
            'business_name' => 'New Name',
            'commission_rate' => 8.25,
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('vendor.business_name', 'New Name')
            ->assertJsonPath('vendor.commission_rate', '8.25')
            ->assertJsonPath('vendor.is_active', false);
    }

    public function test_vendor_can_view_and_update_only_business_name_on_profile(): void
    {
        $vendorUser = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $vendorUser->id,
            'business_name' => 'Original Shop',
            'commission_rate' => 12.00,
            'is_active' => true,
        ]);

        Sanctum::actingAs($vendorUser);

        $this->getJson('/api/vendor/profile')
            ->assertOk()
            ->assertJsonPath('vendor.business_name', 'Original Shop');

        $this->patchJson('/api/vendor/profile', [
            'business_name' => 'Renamed Shop',
            'commission_rate' => 0.01,
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('vendor.business_name', 'Renamed Shop')
            ->assertJsonPath('vendor.commission_rate', '12.00')
            ->assertJsonPath('vendor.is_active', true);

        $this->assertDatabaseHas('vendors', [
            'id' => $vendor->id,
            'business_name' => 'Renamed Shop',
            'commission_rate' => 12.00,
            'is_active' => true,
        ]);
    }
}
