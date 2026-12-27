<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorOrder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderProcessingTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }

    private function createVendor(string $businessName, float $commissionRate = 10.00, bool $isActive = true): array
    {
        $user = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $user->id,
            'business_name' => $businessName,
            'commission_rate' => $commissionRate,
            'is_active' => $isActive,
        ]);

        return [$user, $vendor];
    }

    public function test_customer_checkout_splits_order_by_vendor_and_calculates_totals(): void
    {
        $customer = $this->createUserWithRole('customer');
        [, $vendorA] = $this->createVendor('TechHub', commissionRate: 10.00);
        [, $vendorB] = $this->createVendor('UrbanGear', commissionRate: 12.50);

        $productA = Product::query()->create([
            'vendor_id' => $vendorA->id,
            'name' => 'Keyboard',
            'price' => 50.00,
            'stock' => 10,
            'is_active' => true,
        ]);

        $productB = Product::query()->create([
            'vendor_id' => $vendorB->id,
            'name' => 'Hoodie',
            'price' => 40.00,
            'stock' => 5,
            'is_active' => true,
        ]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/orders', [
            'total_amount' => 0.01,
            'items' => [
                ['product_id' => $productA->id, 'quantity' => 2, 'price' => 0.01],
                ['product_id' => $productB->id, 'quantity' => 1],
            ],
        ]);

        $response->assertCreated()
            ->assertJsonPath('order.total_amount', '140.00')
            ->assertJsonPath('order.status', 'pending')
            ->assertJsonCount(2, 'order.vendor_orders');

        $this->assertDatabaseHas('products', ['id' => $productA->id, 'stock' => 8]);
        $this->assertDatabaseHas('products', ['id' => $productB->id, 'stock' => 4]);

        $this->assertDatabaseHas('vendor_orders', [
            'vendor_id' => $vendorA->id,
            'subtotal' => '100.00',
            'commission_amount' => '10.00',
            'status' => 'pending',
        ]);

        $this->assertDatabaseHas('vendor_orders', [
            'vendor_id' => $vendorB->id,
            'subtotal' => '40.00',
            'commission_amount' => '5.00',
            'status' => 'pending',
        ]);

        $this->assertDatabaseHas('order_items', [
            'product_id' => $productA->id,
            'quantity' => 2,
            'unit_price' => '50.00',
            'total_price' => '100.00',
        ]);
    }

    public function test_duplicate_product_ids_are_merged_before_stock_check(): void
    {
        $customer = $this->createUserWithRole('customer');
        [, $vendor] = $this->createVendor('SingleShop');

        $product = Product::query()->create([
            'vendor_id' => $vendor->id,
            'name' => 'Mouse',
            'price' => 25.00,
            'stock' => 3,
            'is_active' => true,
        ]);

        Sanctum::actingAs($customer);

        $this->postJson('/api/orders', [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
        $this->assertDatabaseCount('orders', 0);

        $this->postJson('/api/orders', [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertCreated()
            ->assertJsonPath('order.total_amount', '75.00')
            ->assertJsonCount(1, 'order.vendor_orders.0.items');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 0]);
    }

    public function test_checkout_rolls_back_completely_when_any_item_lacks_stock(): void
    {
        $customer = $this->createUserWithRole('customer');
        [, $vendorA] = $this->createVendor('Vendor A');
        [, $vendorB] = $this->createVendor('Vendor B');

        $inStock = Product::query()->create([
            'vendor_id' => $vendorA->id,
            'name' => 'In Stock Item',
            'price' => 30.00,
            'stock' => 5,
            'is_active' => true,
        ]);

        $lowStock = Product::query()->create([
            'vendor_id' => $vendorB->id,
            'name' => 'Low Stock Item',
            'price' => 20.00,
            'stock' => 1,
            'is_active' => true,
        ]);

        Sanctum::actingAs($customer);

        $this->postJson('/api/orders', [
            'items' => [
                ['product_id' => $inStock->id, 'quantity' => 2],
                ['product_id' => $lowStock->id, 'quantity' => 3],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertDatabaseHas('products', ['id' => $inStock->id, 'stock' => 5]);
        $this->assertDatabaseHas('products', ['id' => $lowStock->id, 'stock' => 1]);
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('vendor_orders', 0);
        $this->assertDatabaseCount('order_items', 0);
    }

    public function test_checkout_rejects_inactive_product_or_inactive_vendor(): void
    {
        $customer = $this->createUserWithRole('customer');
        [, $activeVendor] = $this->createVendor('Active Vendor');
        [, $inactiveVendor] = $this->createVendor('Inactive Vendor', isActive: false);

        $inactiveProduct = Product::query()->create([
            'vendor_id' => $activeVendor->id,
            'name' => 'Hidden Item',
            'price' => 15.00,
            'stock' => 10,
            'is_active' => false,
        ]);

        $suspendedVendorProduct = Product::query()->create([
            'vendor_id' => $inactiveVendor->id,
            'name' => 'Suspended Vendor Item',
            'price' => 15.00,
            'stock' => 10,
            'is_active' => true,
        ]);

        Sanctum::actingAs($customer);

        $this->postJson('/api/orders', [
            'items' => [['product_id' => $inactiveProduct->id, 'quantity' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->postJson('/api/orders', [
            'items' => [['product_id' => $suspendedVendorProduct->id, 'quantity' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_order_visibility_and_role_authorization_are_enforced(): void
    {
        $admin = $this->createUserWithRole('admin');
        $customerA = $this->createUserWithRole('customer');
        $customerB = $this->createUserWithRole('customer');
        [$vendorUserA, $vendorA] = $this->createVendor('Vendor A');
        [$vendorUserB, $vendorB] = $this->createVendor('Vendor B');

        $productA = Product::query()->create([
            'vendor_id' => $vendorA->id,
            'name' => 'Item A',
            'price' => 10.00,
            'stock' => 10,
            'is_active' => true,
        ]);

        $productB = Product::query()->create([
            'vendor_id' => $vendorB->id,
            'name' => 'Item B',
            'price' => 20.00,
            'stock' => 10,
            'is_active' => true,
        ]);

        // Unauthenticated cannot checkout
        $this->postJson('/api/orders', [
            'items' => [['product_id' => $productA->id, 'quantity' => 1]],
        ])->assertUnauthorized();

        // Vendor cannot place customer order
        Sanctum::actingAs($vendorUserA);
        $this->postJson('/api/orders', [
            'items' => [['product_id' => $productA->id, 'quantity' => 1]],
        ])->assertForbidden();

        // Customer A places order spanning Vendor A & Vendor B
        Sanctum::actingAs($customerA);
        $orderId = $this->postJson('/api/orders', [
            'items' => [
                ['product_id' => $productA->id, 'quantity' => 1],
                ['product_id' => $productB->id, 'quantity' => 1],
            ],
        ])->assertCreated()->json('order.id');

        $vendorOrderA = VendorOrder::query()->where('vendor_id', $vendorA->id)->firstOrFail();
        $vendorOrderB = VendorOrder::query()->where('vendor_id', $vendorB->id)->firstOrFail();

        // Customer A sees own order; Customer B is forbidden
        $this->getJson('/api/orders')->assertOk()->assertJsonPath('total', 1);
        $this->getJson("/api/orders/{$orderId}")->assertOk();

        Sanctum::actingAs($customerB);
        $this->getJson('/api/orders')->assertOk()->assertJsonPath('total', 0);
        $this->getJson("/api/orders/{$orderId}")->assertForbidden();

        // Vendor A sees only Vendor A's vendor order
        Sanctum::actingAs($vendorUserA);
        $this->getJson('/api/vendor/orders')->assertOk()->assertJsonPath('total', 1);
        $this->getJson("/api/vendor/orders/{$vendorOrderA->id}")->assertOk();
        $this->getJson("/api/vendor/orders/{$vendorOrderB->id}")->assertForbidden();

        // Vendor B sees only Vendor B's vendor order
        Sanctum::actingAs($vendorUserB);
        $this->getJson('/api/vendor/orders')->assertOk()->assertJsonPath('total', 1);
        $this->getJson("/api/vendor/orders/{$vendorOrderB->id}")->assertOk();
        $this->getJson("/api/vendor/orders/{$vendorOrderA->id}")->assertForbidden();

        // Admin sees all orders
        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/orders')->assertOk()->assertJsonPath('total', 1);
        $this->getJson("/api/admin/orders/{$orderId}")
            ->assertOk()
            ->assertJsonCount(2, 'order.vendor_orders');
    }
}
