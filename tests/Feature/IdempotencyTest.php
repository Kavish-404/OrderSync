<?php

namespace Tests\Feature;

use App\Models\IdempotencyKey;
use App\Models\Product;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class IdempotencyTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }

    private function createActiveProduct(int $stock = 10, float $price = 50.00): Product
    {
        $vendorUser = $this->createUserWithRole('vendor');
        $vendor = Vendor::query()->create([
            'user_id' => $vendorUser->id,
            'business_name' => 'Demo Shop',
            'commission_rate' => 10.00,
            'is_active' => true,
        ]);

        return Product::query()->create([
            'vendor_id' => $vendor->id,
            'name' => 'Mechanical Keyboard',
            'price' => $price,
            'stock' => $stock,
            'is_active' => true,
        ]);
    }

    public function test_same_key_and_payload_replays_original_order_without_double_deducting_stock(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        Sanctum::actingAs($customer);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ];

        $first = $this->withHeaders(['Idempotency-Key' => 'order-key-1'])
            ->postJson('/api/orders', $payload);

        $first->assertCreated();
        $this->assertNull($first->headers->get('Idempotency-Replayed'));

        $second = $this->withHeaders(['Idempotency-Key' => 'order-key-1'])
            ->postJson('/api/orders', $payload);

        $second->assertCreated()
            ->assertHeader('Idempotency-Replayed', 'true')
            ->assertJsonPath('order.id', $first->json('order.id'))
            ->assertJsonPath('order.total_amount', $first->json('order.total_amount'));

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);
    }

    public function test_different_keys_create_distinct_orders(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        Sanctum::actingAs($customer);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ];

        $first = $this->withHeaders(['Idempotency-Key' => 'key-a'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $second = $this->withHeaders(['Idempotency-Key' => 'key-b'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $this->assertNotSame($first->json('order.id'), $second->json('order.id'));
        $this->assertDatabaseCount('orders', 2);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 6]);
    }

    public function test_same_key_with_different_payload_returns_conflict(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        Sanctum::actingAs($customer);

        $this->withHeaders(['Idempotency-Key' => 'reuse-key'])
            ->postJson('/api/orders', [
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
            ])->assertCreated();

        $this->withHeaders(['Idempotency-Key' => 'reuse-key'])
            ->postJson('/api/orders', [
                'items' => [['product_id' => $product->id, 'quantity' => 3]],
            ])->assertConflict();

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 9]);
    }

    public function test_same_key_is_isolated_per_user(): void
    {
        $customerA = $this->createUserWithRole('customer');
        $customerB = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];

        Sanctum::actingAs($customerA);
        $orderA = $this->withHeaders(['Idempotency-Key' => 'shared-key'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        Sanctum::actingAs($customerB);
        $orderB = $this->withHeaders(['Idempotency-Key' => 'shared-key'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $this->assertNotSame($orderA->json('order.id'), $orderB->json('order.id'));
        $this->assertDatabaseCount('orders', 2);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);
    }

    public function test_failed_checkout_clears_key_so_retry_succeeds_after_restock(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 1);

        Sanctum::actingAs($customer);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
        ];

        $this->withHeaders(['Idempotency-Key' => 'retry-key'])
            ->postJson('/api/orders', $payload)
            ->assertUnprocessable();

        $this->assertDatabaseCount('idempotency_keys', 0);

        $product->update(['stock' => 5]);

        $this->withHeaders(['Idempotency-Key' => 'retry-key'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_processing_key_returns_conflict(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];
        $hash = hash('sha256', (string) json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        IdempotencyKey::query()->create([
            'user_id' => $customer->id,
            'key' => 'inflight-key',
            'endpoint' => 'POST /api/orders',
            'request_hash' => $hash,
            'status' => 'processing',
            'expires_at' => now()->addHours(24),
        ]);

        Sanctum::actingAs($customer);

        $this->withHeaders(['Idempotency-Key' => 'inflight-key'])
            ->postJson('/api/orders', $payload)
            ->assertConflict();

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_expired_key_allows_fresh_order(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];

        Sanctum::actingAs($customer);

        $first = $this->withHeaders(['Idempotency-Key' => 'expiring-key'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        IdempotencyKey::query()
            ->where('key', 'expiring-key')
            ->update(['expires_at' => now()->subMinute()]);

        $second = $this->withHeaders(['Idempotency-Key' => 'expiring-key'])
            ->postJson('/api/orders', $payload)
            ->assertCreated();

        $this->assertNotSame($first->json('order.id'), $second->json('order.id'));
        $this->assertDatabaseCount('orders', 2);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 8]);
    }

    public function test_invalid_idempotency_key_returns_unprocessable(): void
    {
        $customer = $this->createUserWithRole('customer');
        $product = $this->createActiveProduct(stock: 10);

        Sanctum::actingAs($customer);

        $payload = [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];

        $this->withHeaders(['Idempotency-Key' => '   '])
            ->postJson('/api/orders', $payload)
            ->assertUnprocessable();

        $this->withHeaders(['Idempotency-Key' => str_repeat('a', 256)])
            ->postJson('/api/orders', $payload)
            ->assertUnprocessable();

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_unauthenticated_api_request_without_accept_header_returns_401_json(): void
    {
        $this->get('/api/admin/vendors')
            ->assertUnauthorized()
            ->assertJson(['message' => 'Unauthenticated.']);
    }
}
