<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Models\Vendor;
use App\Models\VendorOrder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderFulfillmentTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }

    private function createVendorWithProduct(string $businessName, int $stock = 10, float $price = 50.00): array
    {
        $user = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $user->id,
            'business_name' => $businessName,
            'commission_rate' => 10.00,
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'vendor_id' => $vendor->id,
            'name' => "{$businessName} Item",
            'price' => $price,
            'stock' => $stock,
            'is_active' => true,
        ]);

        return [$user, $vendor, $product];
    }

    private function placeOrderFor(User $customer, array $items): int
    {
        Sanctum::actingAs($customer);

        return (int) $this->postJson('/api/orders', ['items' => $items])
            ->assertCreated()
            ->json('order.id');
    }

    public function test_vendor_can_progress_own_order_through_valid_lifecycle(): void
    {
        $customer = $this->createUserWithRole('customer');
        [$vendorUser, $vendor, $product] = $this->createVendorWithProduct('Vendor A');

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $product->id, 'quantity' => 2],
        ]);
        $vendorOrder = VendorOrder::query()->where('order_id', $orderId)->firstOrFail();

        Sanctum::actingAs($vendorUser);

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'confirmed'])
            ->assertOk()
            ->assertJsonPath('vendor_order.status', 'confirmed')
            ->assertJsonPath('vendor_order.order.status', 'confirmed');

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'shipped'])
            ->assertOk()
            ->assertJsonPath('vendor_order.status', 'shipped')
            ->assertJsonPath('vendor_order.order.status', 'shipped');

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'delivered'])
            ->assertOk()
            ->assertJsonPath('vendor_order.status', 'delivered')
            ->assertJsonPath('vendor_order.order.status', 'delivered');
    }

    public function test_invalid_status_transitions_are_rejected(): void
    {
        $customer = $this->createUserWithRole('customer');
        [$vendorUser, , $product] = $this->createVendorWithProduct('Vendor A');

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $product->id, 'quantity' => 1],
        ]);
        $vendorOrder = VendorOrder::query()->where('order_id', $orderId)->firstOrFail();

        Sanctum::actingAs($vendorUser);

        // Cannot jump pending -> delivered
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'delivered'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'confirmed'])->assertOk();
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'shipped'])->assertOk();

        // Cannot cancel after shipped
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'cancelled'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'delivered'])->assertOk();

        // Cannot reopen delivered
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'pending'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_vendor_cannot_update_another_vendors_order_status(): void
    {
        $customer = $this->createUserWithRole('customer');
        [$vendorUserA] = $this->createVendorWithProduct('Vendor A');
        [, , $productB] = $this->createVendorWithProduct('Vendor B');

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $productB->id, 'quantity' => 1],
        ]);
        $vendorOrderB = VendorOrder::query()->where('order_id', $orderId)->firstOrFail();

        Sanctum::actingAs($vendorUserA);

        $this->patchJson("/api/vendor/orders/{$vendorOrderB->id}/status", ['status' => 'confirmed'])
            ->assertForbidden();
    }

    public function test_vendor_cancel_restores_stock_once_and_blocks_double_cancel(): void
    {
        $customer = $this->createUserWithRole('customer');
        [$vendorUser, , $product] = $this->createVendorWithProduct('Vendor A', stock: 10);

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $product->id, 'quantity' => 3],
        ]);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 7]);

        $vendorOrder = VendorOrder::query()->where('order_id', $orderId)->firstOrFail();

        Sanctum::actingAs($vendorUser);

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'confirmed'])->assertOk();

        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'cancelled'])
            ->assertOk()
            ->assertJsonPath('vendor_order.status', 'cancelled')
            ->assertJsonPath('vendor_order.order.status', 'cancelled');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 10]);

        // Double cancel rejected, stock NOT restored twice
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'cancelled'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 10]);
    }

    public function test_parent_order_status_rolls_up_across_multiple_vendors(): void
    {
        $customer = $this->createUserWithRole('customer');
        [$vendorUserA, $vendorA, $productA] = $this->createVendorWithProduct('Vendor A', stock: 10);
        [$vendorUserB, $vendorB, $productB] = $this->createVendorWithProduct('Vendor B', stock: 10);

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $productA->id, 'quantity' => 2],
            ['product_id' => $productB->id, 'quantity' => 1],
        ]);

        $voA = VendorOrder::query()->where('order_id', $orderId)->where('vendor_id', $vendorA->id)->firstOrFail();
        $voB = VendorOrder::query()->where('order_id', $orderId)->where('vendor_id', $vendorB->id)->firstOrFail();

        // A confirms, B still pending -> parent confirmed
        Sanctum::actingAs($vendorUserA);
        $this->patchJson("/api/vendor/orders/{$voA->id}/status", ['status' => 'confirmed'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'confirmed']);

        // A ships -> parent shipped
        $this->patchJson("/api/vendor/orders/{$voA->id}/status", ['status' => 'shipped'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'shipped']);

        // B cancels -> B stock restored, A still shipped -> parent still shipped
        Sanctum::actingAs($vendorUserB);
        $this->patchJson("/api/vendor/orders/{$voB->id}/status", ['status' => 'cancelled'])->assertOk();
        $this->assertDatabaseHas('products', ['id' => $productB->id, 'stock' => 10]);
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'shipped']);

        // A delivers -> mix of delivered + cancelled -> parent delivered
        Sanctum::actingAs($vendorUserA);
        $this->patchJson("/api/vendor/orders/{$voA->id}/status", ['status' => 'delivered'])->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'delivered']);
    }

    public function test_customer_can_cancel_own_pending_order_and_restore_all_stock(): void
    {
        $customer = $this->createUserWithRole('customer');
        [, , $productA] = $this->createVendorWithProduct('Vendor A', stock: 10);
        [, , $productB] = $this->createVendorWithProduct('Vendor B', stock: 8);

        $orderId = $this->placeOrderFor($customer, [
            ['product_id' => $productA->id, 'quantity' => 2],
            ['product_id' => $productB->id, 'quantity' => 3],
        ]);

        $this->assertDatabaseHas('products', ['id' => $productA->id, 'stock' => 8]);
        $this->assertDatabaseHas('products', ['id' => $productB->id, 'stock' => 5]);

        Sanctum::actingAs($customer);
        $this->postJson("/api/orders/{$orderId}/cancel")
            ->assertOk()
            ->assertJsonPath('order.status', 'cancelled');

        $this->assertDatabaseHas('products', ['id' => $productA->id, 'stock' => 10]);
        $this->assertDatabaseHas('products', ['id' => $productB->id, 'stock' => 8]);
        $this->assertDatabaseMissing('vendor_orders', ['order_id' => $orderId, 'status' => 'pending']);

        // Double cancel rejected
        $this->postJson("/api/orders/{$orderId}/cancel")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('products', ['id' => $productA->id, 'stock' => 10]);
    }

    public function test_customer_cannot_cancel_another_customers_or_confirmed_order(): void
    {
        $customerA = $this->createUserWithRole('customer');
        $customerB = $this->createUserWithRole('customer');
        [$vendorUser, , $product] = $this->createVendorWithProduct('Vendor A', stock: 10);

        $orderId = $this->placeOrderFor($customerA, [
            ['product_id' => $product->id, 'quantity' => 1],
        ]);
        $vendorOrder = VendorOrder::query()->where('order_id', $orderId)->firstOrFail();

        // Customer B cannot cancel Customer A's order
        Sanctum::actingAs($customerB);
        $this->postJson("/api/orders/{$orderId}/cancel")->assertForbidden();

        // Vendor confirms -> Customer A can no longer cancel
        Sanctum::actingAs($vendorUser);
        $this->patchJson("/api/vendor/orders/{$vendorOrder->id}/status", ['status' => 'confirmed'])->assertOk();

        Sanctum::actingAs($customerA);
        $this->postJson("/api/orders/{$orderId}/cancel")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 9]);
    }
}
