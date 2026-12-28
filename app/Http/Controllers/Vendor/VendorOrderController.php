<?php

namespace App\Http\Controllers\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateVendorOrderStatusRequest;
use App\Models\VendorOrder;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class VendorOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $vendor = $request->user()->vendor;

        abort_if(! $vendor, 403, 'Vendor profile not found.');

        $orders = $vendor->vendorOrders()
            ->with([
                'order:id,user_id,status,created_at',
                'items.product:id,name',
            ])
            ->latest()
            ->paginate(15);

        return response()->json($orders);
    }

    public function show(VendorOrder $vendorOrder): JsonResponse
    {
        Gate::authorize('view', $vendorOrder);

        $vendorOrder->load([
            'order:id,user_id,status,created_at',
            'items.product:id,name',
        ]);

        return response()->json([
            'vendor_order' => $vendorOrder,
        ]);
    }

    public function updateStatus(
        UpdateVendorOrderStatusRequest $request,
        VendorOrder $vendorOrder,
        OrderService $orderService
    ): JsonResponse {
        Gate::authorize('updateStatus', $vendorOrder);

        $updated = $orderService->updateVendorOrderStatus(
            $vendorOrder,
            $request->validated('status')
        );

        return response()->json([
            'message' => 'Vendor order status updated successfully',
            'vendor_order' => $updated,
        ]);
    }
}
