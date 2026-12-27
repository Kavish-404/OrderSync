<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AdjustStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $minQuantity = $this->input('operation') === 'set' ? 0 : 1;

        return [
            'operation' => ['required', 'string', 'in:set,increment,decrement'],
            'quantity' => ['required', 'integer', "min:{$minQuantity}"],
        ];
    }
}
