<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    public function adjustStock(Product $product, string $operation, int $quantity): Product
    {
        return DB::transaction(function () use ($product, $operation, $quantity): Product {
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);

            $newStock = match ($operation) {
                'set' => $quantity,
                'increment' => $locked->stock + $quantity,
                'decrement' => $this->calculateDecrementedStock($locked->stock, $quantity),
                default => throw ValidationException::withMessages([
                    'operation' => ['Invalid stock operation.'],
                ]),
            };

            if ($newStock < 0) {
                throw ValidationException::withMessages([
                    'quantity' => ['Stock cannot be negative.'],
                ]);
            }

            $locked->stock = $newStock;
            $locked->save();

            return $locked;
        });
    }

    public function reserveStock(Product $lockedProduct, int $quantity): void
    {
        if ($quantity < 1) {
            throw ValidationException::withMessages([
                'items' => ['Quantity must be at least 1.'],
            ]);
        }

        if ($quantity > $lockedProduct->stock) {
            throw ValidationException::withMessages([
                'items' => ["Insufficient stock for product '{$lockedProduct->name}'. Available: {$lockedProduct->stock}, requested: {$quantity}."],
            ]);
        }

        $lockedProduct->stock -= $quantity;
        $lockedProduct->save();
    }

    public function releaseStock(Product $lockedProduct, int $quantity): void
    {
        if ($quantity < 1) {
            throw ValidationException::withMessages([
                'quantity' => ['Quantity to release must be at least 1.'],
            ]);
        }

        $lockedProduct->stock += $quantity;
        $lockedProduct->save();
    }

    private function calculateDecrementedStock(int $currentStock, int $quantity): int
    {
        if ($quantity > $currentStock) {
            throw ValidationException::withMessages([
                'quantity' => ['Insufficient stock to decrement.'],
            ]);
        }

        return $currentStock - $quantity;
    }
}
