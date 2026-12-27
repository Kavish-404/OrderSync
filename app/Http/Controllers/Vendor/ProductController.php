<?php

namespace App\Http\Controllers\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdjustStockRequest;
use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Product;
use App\Models\Vendor;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $vendor = $this->requireVendor($request);

        $products = $vendor->products()
            ->latest()
            ->paginate(15);

        return response()->json($products);
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $vendor = $this->requireVendor($request, mustBeActive: true);
        $validated = $request->validated();

        $product = $vendor->products()->create([
            'name' => $validated['name'],
            'price' => $validated['price'],
            'stock' => $validated['stock'] ?? 0,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Product created successfully',
            'product' => $product,
        ], 201);
    }

    public function show(Product $product): JsonResponse
    {
        Gate::authorize('view', $product);

        return response()->json([
            'product' => $product,
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        Gate::authorize('update', $product);

        $product->update($request->validated());

        return response()->json([
            'message' => 'Product updated successfully',
            'product' => $product->fresh(),
        ]);
    }

    public function destroy(Product $product): JsonResponse
    {
        Gate::authorize('delete', $product);

        $product->update(['is_active' => false]);

        return response()->json([
            'message' => 'Product deactivated successfully',
            'product' => $product->fresh(),
        ]);
    }

    public function adjustStock(
        AdjustStockRequest $request,
        Product $product,
        InventoryService $inventory
    ): JsonResponse {
        Gate::authorize('manageStock', $product);
        $this->requireVendor($request, mustBeActive: true);

        $validated = $request->validated();

        $updated = $inventory->adjustStock(
            $product,
            $validated['operation'],
            (int) $validated['quantity']
        );

        return response()->json([
            'message' => 'Stock updated successfully',
            'product' => $updated,
        ]);
    }

    private function requireVendor(Request $request, bool $mustBeActive = false): Vendor
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'Vendor profile not found.');
        abort_if($mustBeActive && ! $vendor->is_active, 403, 'Vendor account is inactive.');

        return $vendor;
    }
}
