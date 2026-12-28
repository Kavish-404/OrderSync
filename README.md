# OrderSync

OrderSync is a **multi-vendor order management and inventory orchestration platform** built with **Laravel**, **MySQL**, **Sanctum**, and a **React.js + Tailwind CSS** dashboard.

Unlike a basic e-commerce app, OrderSync focuses on the backend engineering problems of a real marketplace: atomic order splitting, preventing overselling under concurrency, idempotent checkout retries, independent vendor fulfillment, and automatic inventory restoration on cancellation.

---

## Core Engineering Highlights

- **Atomic Multi-Vendor Order Splitting** — A single customer checkout (`POST /api/orders`) splits into one parent `orders` row, one `vendor_orders` row per vendor (with commission snapshot), and `order_items` rows (with unit price snapshot) inside a single `DB::transaction`.
- **Deadlock-Free Pessimistic Locking** — Product IDs are merged and sorted in ascending order before acquiring `SELECT ... FOR UPDATE` locks, preventing deadlocks and negative stock.
- **Server-Side Financial Integrity** — Prices, subtotals, commissions, and totals are always computed server-side in integer cents; client-supplied prices are ignored.
- **Idempotent Checkout (`Idempotency-Key`)** — Retrying the same checkout returns the saved `2xx` response (`Idempotency-Replayed: true`) without creating duplicate orders or double-deducting stock. Reusing a key with a different payload or while in flight returns `409 Conflict`. Failed (`4xx`/`5xx`) keys are cleared for safe retries.
- **Fulfillment Lifecycle & Status Rollup** — Vendors independently advance only their own `vendor_orders` (`pending → confirmed → shipped → delivered` or `cancelled`), and the parent `orders.status` recalculates automatically.
- **Automatic Stock Release** — Cancelling a vendor order (`pending`/`confirmed`) or a customer order (`pending`) locks rows and restores inventory atomically, blocking double-cancels.
- **Role-Based Access & Ownership Policies** — Sanctum Bearer auth with `RoleMiddleware` (`admin`, `vendor`, `customer`) and Laravel Policies (`ProductPolicy`, `OrderPolicy`, `VendorOrderPolicy`).
- **React.js Dashboards** — Sidebar-based SPA with dedicated **Customer**, **Vendor**, and **Admin** workspaces talking directly to the `/api/*` endpoints.

---

## Tech Stack

- **Backend:** PHP 8.3+, Laravel 13, Laravel Sanctum
- **Database:** MySQL 8 (SQLite `:memory:` for PHPUnit)
- **Frontend:** React 19, React Router, Tailwind CSS v4, Vite 8
- **Testing:** PHPUnit (35 feature/unit tests passing)

---

## Architecture & Project Structure

```text
app/
├── Http/
│   ├── Controllers/
│   │   ├── AuthController.php               # register, login, me, logout
│   │   ├── ProductCatalogController.php     # public active product catalog
│   │   ├── OrderController.php              # customer checkout, history, cancel
│   │   ├── Admin/                           # vendors, users, all orders
│   │   └── Vendor/                          # profile, products/stock, vendor orders
│   ├── Middleware/
│   │   ├── RoleMiddleware.php               # role:admin|vendor|customer
│   │   └── EnsureIdempotency.php            # Idempotency-Key middleware
│   └── Requests/                            # Form Request validators
├── Models/                                  # User, Vendor, Product, Order, VendorOrder, OrderItem, IdempotencyKey
├── Policies/                                # ProductPolicy, OrderPolicy, VendorOrderPolicy
└── Services/
    ├── InventoryService.php                 # locked adjustStock, reserveStock, releaseStock
    └── OrderService.php                     # placeOrder, updateVendorOrderStatus, cancelOrder, syncOrderStatus

resources/js/
├── main.jsx / App.jsx / api.js              # SPA entry, role-protected routes, API client
├── components/                              # Layout, Modal, ConfirmModal, StatusBadge, Toast, Icons
└── pages/                                   # LoginPage, CustomerDashboard, VendorDashboard, AdminDashboard
```

---

## Getting Started

### 1. Install dependencies
```powershell
composer install
npm install
```

### 2. Configure environment & database
```powershell
copy .env.example .env
php artisan key:generate
```
Update `DB_*` settings in `.env` to match your MySQL instance, then migrate and seed:
```powershell
php artisan migrate
php artisan db:seed --class=OrderSyncSeeder
```

### 3. Build frontend & run server
```powershell
npm run build
php artisan serve
```
Open **`http://localhost:8000`** in your browser. *(For frontend hot reload during development, run `npm run dev` in a separate terminal.)*

### 4. Run tests
```powershell
php artisan test
```

---

## Demo Accounts *(password: `password123`)*

| Role | Name | Email | Store / Notes |
|---|---|---|---|
| `admin` | OrderSync Admin | `admin@ordersync.test` | Full platform access |
| `vendor` | TechHub Owner | `vendor1@ordersync.test` | TechHub Electronics (`10%`) |
| `vendor` | UrbanGear Owner | `vendor2@ordersync.test` | UrbanGear Apparel (`12.5%`) |
| `vendor` | HomeNest Owner | `vendor3@ordersync.test` | HomeNest Living (`8%`) |
| `customer` | Demo Customer | `customer@ordersync.test` | Buyer account |
| `customer` | Alice Patel | `alice@ordersync.test` | Buyer account |

*(On `APP_ENV=local`, the login screen also provides one-click demo login buttons.)*

---

## API Overview

### Auth & Catalog
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/register` | Public | Register a new `customer` account |
| `POST` | `/api/login` | Public | Authenticate & receive Sanctum token |
| `GET` | `/api/me` | Auth | Current authenticated user |
| `POST` | `/api/logout` | Auth | Revoke current access token |
| `GET` | `/api/products` | Public | Active products from active vendors (`?search=`, `?vendor_id=`) |
| `GET` | `/api/products/{product}` | Public | Single active product |

### Customer (`role:customer`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/orders` | Place order (supports optional `Idempotency-Key` header) |
| `GET` | `/api/orders` | List own orders |
| `GET` | `/api/orders/{order}` | View own order & vendor splits |
| `POST` | `/api/orders/{order}/cancel` | Cancel own `pending` order & restore stock |

### Vendor (`role:vendor`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` / `PATCH` | `/api/vendor/profile` | View / rename own shop (`commission_rate` is read-only) |
| `GET` / `POST` | `/api/vendor/products` | List / create own products |
| `GET` / `PATCH` / `DELETE` | `/api/vendor/products/{product}` | View / update / deactivate own product |
| `PATCH` | `/api/vendor/products/{product}/stock` | Locked stock adjustment (`set`, `increment`, `decrement`) |
| `GET` | `/api/vendor/orders` | List own `vendor_orders` |
| `GET` | `/api/vendor/orders/{vendorOrder}` | View own vendor order |
| `PATCH` | `/api/vendor/orders/{vendorOrder}/status` | Advance fulfillment status / cancel & restore stock |

### Admin (`role:admin`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/users` | List users (supports `?role=customer`) |
| `GET` / `POST` | `/api/admin/vendors` | List / onboard vendors (promotes customer atomically) |
| `GET` / `PATCH` | `/api/admin/vendors/{vendor}` | View / update commission rate or suspend vendor |
| `GET` | `/api/admin/orders` | List all marketplace orders |
| `GET` | `/api/admin/orders/{order}` | View full order with all vendor splits |

---

## Roadmap

- [x] **Phase 1:** Database schema & core migrations
- [x] **Phase 2:** Sanctum authentication & role-based middleware
- [x] **Phase 3:** Vendor management, product CRUD & locked inventory APIs
- [x] **Phase 4:** Atomic multi-vendor order splitting & pessimistic locking
- [x] **Phase 5:** Idempotent checkout (`Idempotency-Key`)
- [x] **Phase 6:** Order fulfillment lifecycle, parent status rollup & stock release
- [x] **Web Dashboard:** React.js + Tailwind v4 SPA for Customer, Vendor & Admin
- [ ] **Phase 7:** Structured logging, Laravel Queues, Redis caching/locking & Docker Compose setup

---

## Notes
- Rate limiting on `POST /api/login` (`throttle:5,1`) is temporarily commented out in `routes/api.php` for local testing — re-enable it before deploying to production.
