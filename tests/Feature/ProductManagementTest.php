<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createVendor(string $businessName, bool $isActive = true): array
    {
        $user = User::factory()->create();
        $user->role = 'vendor';
        $user->save();

        $vendor = Vendor::query()->create([
            'user_id' => $user->id,
            'business_name' => $businessName,
            'commission_rate' => 10.00,
            'is_active' => $isActive,
        ]);

        return [$user, $vendor];
    }

    public function test_vendor_can_create_list_view_update_and_deactivate_own_product(): void
    {
        [$vendorUser] = $this->createVendor('Tech Store');
        Sanctum::actingAs($vendorUser);

        $createResponse = $this->postJson('/api/vendor/products', [
            'name' => 'Keyboard',
            'price' => 49.99,
            'stock' => 10,
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('product.name', 'Keyboard')
            ->assertJsonPath('product.stock', 10)
            ->assertJsonPath('product.is_active', true);

        $productId = $createResponse->json('product.id');

        $this->getJson('/api/vendor/products')
            ->assertOk()
            ->assertJsonPath('total', 1);

        $this->getJson("/api/vendor/products/{$productId}")
            ->assertOk()
            ->assertJsonPath('product.id', $productId);

        $this->patchJson("/api/vendor/products/{$productId}", [
            'name' => 'Mechanical Keyboard',
            'price' => 79.99,
        ])->assertOk()
            ->assertJsonPath('product.name', 'Mechanical Keyboard')
            ->assertJsonPath('product.price', '79.99');

        $this->deleteJson("/api/vendor/products/{$productId}")
            ->assertOk()
            ->assertJsonPath('product.is_active', false);

        $this->assertDatabaseHas('products', [
            'id' => $productId,
            'is_active' => false,
        ]);
    }

    public function test_vendor_cannot_access_or_modify_another_vendors_product(): void
    {
        [$vendorA] = $this->createVendor('Vendor A');
        [, $vendorBRecord] = $this->createVendor('Vendor B');

        $otherProduct = Product::query()->create([
            'vendor_id' => $vendorBRecord->id,
            'name' => 'Vendor B Product',
            'price' => 25.00,
            'stock' => 5,
            'is_active' => true,
        ]);

        Sanctum::actingAs($vendorA);

        $this->getJson("/api/vendor/products/{$otherProduct->id}")->assertForbidden();
        $this->patchJson("/api/vendor/products/{$otherProduct->id}", ['name' => 'Hijacked'])->assertForbidden();
        $this->deleteJson("/api/vendor/products/{$otherProduct->id}")->assertForbidden();
        $this->patchJson("/api/vendor/products/{$otherProduct->id}/stock", [
            'operation' => 'increment',
            'quantity' => 5,
        ])->assertForbidden();
    }

    public function test_inactive_vendor_cannot_create_products_or_adjust_stock(): void
    {
        [$inactiveUser, $inactiveVendor] = $this->createVendor('Suspended Vendor', isActive: false);
        $product = Product::query()->create([
            'vendor_id' => $inactiveVendor->id,
            'name' => 'Existing Item',
            'price' => 10.00,
            'stock' => 5,
            'is_active' => true,
        ]);

        Sanctum::actingAs($inactiveUser);

        $this->postJson('/api/vendor/products', [
            'name' => 'New Item',
            'price' => 15.00,
        ])->assertForbidden();

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'increment',
            'quantity' => 5,
        ])->assertForbidden();
    }

    public function test_stock_adjustments_work_and_prevent_negative_stock(): void
    {
        [$vendorUser, $vendor] = $this->createVendor('Stock Vendor');
        $product = Product::query()->create([
            'vendor_id' => $vendor->id,
            'name' => 'Widget',
            'price' => 20.00,
            'stock' => 10,
            'is_active' => true,
        ]);

        Sanctum::actingAs($vendorUser);

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'increment',
            'quantity' => 5,
        ])->assertOk()->assertJsonPath('product.stock', 15);

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'decrement',
            'quantity' => 7,
        ])->assertOk()->assertJsonPath('product.stock', 8);

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'decrement',
            'quantity' => 9,
        ])->assertUnprocessable()->assertJsonValidationErrors('quantity');

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'stock' => 8,
        ]);

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'set',
            'quantity' => 0,
        ])->assertOk()->assertJsonPath('product.stock', 0);

        $this->patchJson("/api/vendor/products/{$product->id}/stock", [
            'operation' => 'set',
            'quantity' => -1,
        ])->assertUnprocessable()->assertJsonValidationErrors('quantity');
    }

    public function test_public_catalog_returns_only_active_products_from_active_vendors(): void
    {
        [, $activeVendor] = $this->createVendor('Active Vendor', isActive: true);
        [, $inactiveVendor] = $this->createVendor('Inactive Vendor', isActive: false);

        $visible = Product::query()->create([
            'vendor_id' => $activeVendor->id,
            'name' => 'Visible Laptop Stand',
            'price' => 35.00,
            'stock' => 12,
            'is_active' => true,
        ]);

        $hiddenInactiveProduct = Product::query()->create([
            'vendor_id' => $activeVendor->id,
            'name' => 'Hidden Inactive Item',
            'price' => 15.00,
            'stock' => 4,
            'is_active' => false,
        ]);

        $hiddenInactiveVendorProduct = Product::query()->create([
            'vendor_id' => $inactiveVendor->id,
            'name' => 'Hidden Suspended Vendor Item',
            'price' => 25.00,
            'stock' => 9,
            'is_active' => true,
        ]);

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $visible->id)
            ->assertJsonPath('data.0.vendor.business_name', 'Active Vendor');

        $this->getJson("/api/products?search=Stand")
            ->assertOk()
            ->assertJsonPath('total', 1);

        $this->getJson("/api/products?vendor_id={$inactiveVendor->id}")
            ->assertOk()
            ->assertJsonPath('total', 0);

        $this->getJson("/api/products/{$visible->id}")
            ->assertOk()
            ->assertJsonPath('product.id', $visible->id);

        $this->getJson("/api/products/{$hiddenInactiveProduct->id}")->assertNotFound();
        $this->getJson("/api/products/{$hiddenInactiveVendorProduct->id}")->assertNotFound();
    }
}
