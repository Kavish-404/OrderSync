<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\AuthController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');


Route::post('/register',[AuthController::class,'register']);

Route::post('/login',[AuthController::class,'login'])->middleware('throttle:5,1');

Route::get('/me', [AuthController::class, 'me'])
    ->middleware('auth:sanctum');

Route::post('/logout', [AuthController::class, 'logout'])
    ->middleware('auth:sanctum');

// Route::get('/admin/test', function () {
//     return response()->json([
//         'message' => 'Welcome Admin'
//     ]);
// })->middleware(['auth:sanctum', 'role:admin']);