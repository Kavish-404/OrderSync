<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOrderRequest;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orders = $request->user()
            ->orders()
            ->with([
                'vendorOrders.vendor:id,business_name',
                'vendorOrders.items.product:id,name',
            ])
            ->latest()
            ->paginate(15);

        return response()->json($orders);
    }

    public function store(StoreOrderRequest $request, OrderService $orderService): JsonResponse
    {
        $order = $orderService->placeOrder(
            $request->user(),
            $request->validated('items')
        );

        return response()->json([
            'message' => 'Order placed successfully',
            'order' => $order,
        ], 201);
    }

    public function show(Order $order): JsonResponse
    {
        Gate::authorize('view', $order);

        $order->load([
            'vendorOrders.vendor:id,business_name',
            'vendorOrders.items.product:id,name',
        ]);

        return response()->json([
            'order' => $order,
        ]);
    }

    public function cancel(Order $order, OrderService $orderService): JsonResponse
    {
        Gate::authorize('cancel', $order);

        $cancelled = $orderService->cancelOrder($order);

        return response()->json([
            'message' => 'Order cancelled successfully',
            'order' => $cancelled,
        ]);
    }
}
