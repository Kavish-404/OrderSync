<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class OrderSyncSeeder extends Seeder
{
    public function run(): void
    {
        $this->upsertUser('OrderSync Admin', 'admin@ordersync.test', 'admin');

        $this->upsertUser('Demo Customer', 'customer@ordersync.test', 'customer');
        $this->upsertUser('Alice Patel', 'alice@ordersync.test', 'customer');

        $vendorUserOne = $this->upsertUser('TechHub Owner', 'vendor1@ordersync.test', 'vendor');
        $vendorOne = Vendor::query()->firstOrCreate(
            ['user_id' => $vendorUserOne->id],
            [
                'business_name' => 'TechHub Electronics',
                'commission_rate' => 10.00,
                'is_active' => true,
            ]
        );

        $vendorUserTwo = $this->upsertUser('UrbanGear Owner', 'vendor2@ordersync.test', 'vendor');
        $vendorTwo = Vendor::query()->firstOrCreate(
            ['user_id' => $vendorUserTwo->id],
            [
                'business_name' => 'UrbanGear Apparel',
                'commission_rate' => 12.50,
                'is_active' => true,
            ]
        );

        $vendorUserThree = $this->upsertUser('HomeNest Owner', 'vendor3@ordersync.test', 'vendor');
        $vendorThree = Vendor::query()->firstOrCreate(
            ['user_id' => $vendorUserThree->id],
            [
                'business_name' => 'HomeNest Living',
                'commission_rate' => 8.00,
                'is_active' => true,
            ]
        );

        $this->seedProducts($vendorOne, [
            ['name' => 'Mechanical Keyboard', 'price' => 79.99, 'stock' => 25, 'is_active' => true],
            ['name' => 'Wireless Mouse', 'price' => 39.50, 'stock' => 40, 'is_active' => true],
            ['name' => 'USB-C Monitor', 'price' => 249.00, 'stock' => 8, 'is_active' => true],
            ['name' => 'Legacy USB Hub', 'price' => 19.99, 'stock' => 5, 'is_active' => false],
        ]);

        $this->seedProducts($vendorTwo, [
            ['name' => 'Canvas Backpack', 'price' => 54.00, 'stock' => 15, 'is_active' => true],
            ['name' => 'Cotton Hoodie', 'price' => 45.00, 'stock' => 30, 'is_active' => true],
            ['name' => 'Running Cap', 'price' => 18.00, 'stock' => 3, 'is_active' => true],
        ]);

        $this->seedProducts($vendorThree, [
            ['name' => 'LED Desk Lamp', 'price' => 34.00, 'stock' => 20, 'is_active' => true],
            ['name' => 'Ceramic Mug Set', 'price' => 22.50, 'stock' => 12, 'is_active' => true],
        ]);
    }

    private function upsertUser(string $name, string $email, string $role): User
    {
        $user = User::query()->firstOrNew(['email' => $email]);
        $user->name = $name;

        if (! $user->exists) {
            $user->password = Hash::make('password123');
        }

        $user->role = $role;
        $user->save();

        return $user;
    }

    private function seedProducts(Vendor $vendor, array $products): void
    {
        foreach ($products as $data) {
            Product::query()->firstOrCreate(
                [
                    'vendor_id' => $vendor->id,
                    'name' => $data['name'],
                ],
                [
                    'price' => $data['price'],
                    'stock' => $data['stock'],
                    'is_active' => $data['is_active'],
                ]
            );
        }
    }
}
