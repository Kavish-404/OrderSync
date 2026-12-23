<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model {
    protected $fillable = {
        'user_id',
        'total_amount',
        'status'
    };

    protected $casts = [
        'total_amount' => 'decimal:2'
    ];

    public function user(){
        return $this->belongsTo(User::Class);
    }

    public function vendorOrders()
    {
        return $this->hasMany(VendorOrder::class);
    }

}