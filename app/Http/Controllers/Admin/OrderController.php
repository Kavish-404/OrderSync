<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;

class OrderController extends Controller
{
    public function index(): JsonResponse
    {
        $orders = Order::query()
            ->with([
                'user:id,name,email',
                'vendorOrders.vendor:id,business_name',
                'vendorOrders.items.product:id,name',
            ])
            ->latest()
            ->paginate(15);

        return response()->json($orders);
    }

    public function show(Order $order): JsonResponse
    {
        $order->load([
            'user:id,name,email',
            'vendorOrders.vendor:id,business_name',
            'vendorOrders.items.product:id,name',
        ]);

        return response()->json([
            'order' => $order,
        ]);
    }
}
