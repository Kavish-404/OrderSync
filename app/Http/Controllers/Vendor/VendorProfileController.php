<?php

namespace App\Http\Controllers\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateVendorProfileRequest;
use App\Models\Vendor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VendorProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'vendor' => $this->resolveVendor($request),
        ]);
    }

    public function update(UpdateVendorProfileRequest $request): JsonResponse
    {
        $vendor = $this->resolveVendor($request);
        $vendor->update($request->validated());

        return response()->json([
            'message' => 'Vendor profile updated successfully',
            'vendor' => $vendor->fresh(),
        ]);
    }

    private function resolveVendor(Request $request): Vendor
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 404, 'Vendor profile not found.');

        return $vendor;
    }
}
