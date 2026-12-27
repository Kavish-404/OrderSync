<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;


class Product extends Model {
    protected $fillable = [
        'vendor_id',
        'name',
        'price',
        'stock',
        'is_active'
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'stock' => 'integer',
        'is_active' => 'boolean'
    ];

    public function vendor()
    {
        return $this->belongsTo(Vendor::class);
    }

    public function orderItems()
    {
        return $this->hasMany(OrderItem::class);
    }
}