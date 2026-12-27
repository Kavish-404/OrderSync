<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreVendorRequest;
use App\Http\Requests\UpdateVendorRequest;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class VendorController extends Controller
{
    public function index(): JsonResponse
    {
        $vendors = Vendor::query()
            ->with('user:id,name,email,role')
            ->withCount('products')
            ->latest()
            ->paginate(15);

        return response()->json($vendors);
    }

    public function store(StoreVendorRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $vendor = DB::transaction(function () use ($validated): Vendor {
            $user = User::query()->lockForUpdate()->findOrFail($validated['user_id']);

            $vendor = Vendor::query()->create([
                'user_id' => $user->id,
                'business_name' => $validated['business_name'],
                'commission_rate' => $validated['commission_rate'] ?? 10.00,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $user->role = 'vendor';
            $user->save();

            return $vendor->load('user:id,name,email,role');
        });

        return response()->json([
            'message' => 'Vendor created successfully',
            'vendor' => $vendor,
        ], 201);
    }

    public function show(Vendor $vendor): JsonResponse
    {
        $vendor->load('user:id,name,email,role')->loadCount('products');

        return response()->json([
            'vendor' => $vendor,
        ]);
    }

    public function update(UpdateVendorRequest $request, Vendor $vendor): JsonResponse
    {
        $vendor->update($request->validated());

        return response()->json([
            'message' => 'Vendor updated successfully',
            'vendor' => $vendor->fresh()->load('user:id,name,email,role'),
        ]);
    }
}
