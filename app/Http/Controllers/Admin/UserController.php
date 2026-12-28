<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->select(['id', 'name', 'email', 'role', 'created_at'])
            ->with('vendor:id,user_id,business_name,is_active');

        if ($request->filled('role')) {
            $query->where('role', $request->string('role')->toString());
        }

        return response()->json([
            'users' => $query->orderBy('id')->get(),
        ]);
    }
}

