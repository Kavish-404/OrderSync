<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->where('is_active', true)
            ->whereHas('vendor', fn ($q) => $q->where('is_active', true))
            ->with('vendor:id,business_name');

        if ($request->filled('search')) {
            $search = $request->string('search')->trim()->toString();
            $query->where('name', 'like', "%{$search}%");
        }

        if ($request->filled('vendor_id')) {
            $query->where('vendor_id', $request->integer('vendor_id'));
        }

        return response()->json(
            $query->latest()->paginate(15)
        );
    }

    public function show(Product $product): JsonResponse
    {
        $product->load('vendor:id,business_name,is_active');

        abort_if(! $product->is_active || ! $product->vendor?->is_active, 404, 'Product not found.');

        $product->vendor->makeHidden('is_active');

        return response()->json([
            'product' => $product,
        ]);
    }
}
