<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

class StoreVendorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => [
                'required',
                'integer',
                'exists:users,id',
                'unique:vendors,user_id',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $user = User::query()->find($value);

                    if ($user && $user->role === 'admin') {
                        $fail('An admin user cannot be converted into a vendor.');
                    }
                },
            ],
            'business_name' => ['required', 'string', 'max:255'],
            'commission_rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
