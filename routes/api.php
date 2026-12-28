<?php

use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\VendorController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ProductCatalogController;
use App\Http\Controllers\Vendor\ProductController as VendorProductController;
use App\Http\Controllers\Vendor\VendorOrderController;
use App\Http\Controllers\Vendor\VendorProfileController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Authentication
Route::post('/register', [AuthController::class, 'register']);
// Rate limiting temporarily disabled for local testing:
// Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

// Public product catalog
Route::get('/products', [ProductCatalogController::class, 'index']);
Route::get('/products/{product}', [ProductCatalogController::class, 'show']);

// Customer orders
Route::middleware(['auth:sanctum', 'role:customer'])->group(function (): void {
    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store'])->middleware('idempotent');
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
});

// Admin vendor & order management
Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function (): void {
    Route::get('/vendors', [VendorController::class, 'index']);
    Route::post('/vendors', [VendorController::class, 'store']);
    Route::get('/vendors/{vendor}', [VendorController::class, 'show']);
    Route::patch('/vendors/{vendor}', [VendorController::class, 'update']);

    Route::get('/orders', [AdminOrderController::class, 'index']);
    Route::get('/orders/{order}', [AdminOrderController::class, 'show']);

    Route::get('/users', [AdminUserController::class, 'index']);
});

// Vendor profile, products, inventory & orders
Route::prefix('vendor')->middleware(['auth:sanctum', 'role:vendor'])->group(function (): void {
    Route::get('/profile', [VendorProfileController::class, 'show']);
    Route::patch('/profile', [VendorProfileController::class, 'update']);

    Route::get('/products', [VendorProductController::class, 'index']);
    Route::post('/products', [VendorProductController::class, 'store']);
    Route::get('/products/{product}', [VendorProductController::class, 'show']);
    Route::patch('/products/{product}', [VendorProductController::class, 'update']);
    Route::delete('/products/{product}', [VendorProductController::class, 'destroy']);
    Route::patch('/products/{product}/stock', [VendorProductController::class, 'adjustStock']);

    Route::get('/orders', [VendorOrderController::class, 'index']);
    Route::get('/orders/{vendorOrder}', [VendorOrderController::class, 'show']);
    Route::patch('/orders/{vendorOrder}/status', [VendorOrderController::class, 'updateStatus']);
});
