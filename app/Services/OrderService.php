<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorOrder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private readonly InventoryService $inventory
    ) {}

    /**
     * Atomically validate, lock stock, split by vendor, and create an order.
     *
     * @param  array<int, array{product_id: int|string, quantity: int|string}>  $items
     */
    public function placeOrder(User $customer, array $items): Order
    {
        $quantitiesByProduct = $this->mergeQuantities($items);
        ksort($quantitiesByProduct);
        $productIds = array_keys($quantitiesByProduct);

        return DB::transaction(function () use ($customer, $productIds, $quantitiesByProduct): Order {
            $lockedProducts = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->with('vendor')
                ->get()
                ->keyBy('id');

            $groupedByVendor = [];
            $orderTotalCents = 0;

            foreach ($productIds as $productId) {
                $product = $lockedProducts->get($productId);
                $quantity = $quantitiesByProduct[$productId];

                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => ["Product #{$productId} does not exist."],
                    ]);
                }

                if (! $product->is_active || ! $product->vendor || ! $product->vendor->is_active) {
                    throw ValidationException::withMessages([
                        'items' => ["Product '{$product->name}' is not available for purchase."],
                    ]);
                }

                $this->inventory->reserveStock($product, $quantity);

                $unitPriceCents = $this->toCents((string) $product->price);
                $lineTotalCents = $unitPriceCents * $quantity;
                $orderTotalCents += $lineTotalCents;

                $vendorId = $product->vendor_id;

                if (! isset($groupedByVendor[$vendorId])) {
                    $groupedByVendor[$vendorId] = [
                        'vendor' => $product->vendor,
                        'subtotal_cents' => 0,
                        'lines' => [],
                    ];
                }

                $groupedByVendor[$vendorId]['subtotal_cents'] += $lineTotalCents;
                $groupedByVendor[$vendorId]['lines'][] = [
                    'product_id' => $product->id,
                    'quantity' => $quantity,
                    'unit_price' => $this->formatCents($unitPriceCents),
                    'total_price' => $this->formatCents($lineTotalCents),
                ];
            }

            $order = Order::query()->create([
                'user_id' => $customer->id,
                'total_amount' => $this->formatCents($orderTotalCents),
                'status' => 'pending',
            ]);

            foreach ($groupedByVendor as $vendorId => $group) {
                $subtotalCents = $group['subtotal_cents'];
                $commissionRate = (float) $group['vendor']->commission_rate;
                $commissionCents = (int) round($subtotalCents * $commissionRate / 100);

                $vendorOrder = VendorOrder::query()->create([
                    'order_id' => $order->id,
                    'vendor_id' => $vendorId,
                    'subtotal' => $this->formatCents($subtotalCents),
                    'commission_amount' => $this->formatCents($commissionCents),
                    'status' => 'pending',
                ]);

                foreach ($group['lines'] as $line) {
                    OrderItem::query()->create([
                        'vendor_order_id' => $vendorOrder->id,
                        'product_id' => $line['product_id'],
                        'quantity' => $line['quantity'],
                        'unit_price' => $line['unit_price'],
                        'total_price' => $line['total_price'],
                    ]);
                }
            }

            return $order->load([
                'vendorOrders.vendor:id,business_name',
                'vendorOrders.items.product:id,name',
            ]);
        }, attempts: 3);
    }

    /**
     * @param  array<int, array{product_id: int|string, quantity: int|string}>  $items
     * @return array<int, int>
     */
    private function mergeQuantities(array $items): array
    {
        $merged = [];

        foreach ($items as $item) {
            $productId = (int) $item['product_id'];
            $quantity = (int) $item['quantity'];
            $merged[$productId] = ($merged[$productId] ?? 0) + $quantity;
        }

        return $merged;
    }

    private function toCents(string $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    private function formatCents(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
