# DATABASE_SCHEMA.md — Zovi Supabase PostgreSQL Schema

> **Source of Truth:** [database_setup.sql](file:///C:/Users/sinch/OneDrive/Desktop/ZOVII/database_setup.sql) + [20261204_02_phase2_storefront.sql](file:///C:/Users/sinch/OneDrive/Desktop/ZOVII/supabase/migrations/20261204_02_phase2_storefront.sql)
> **Execution Status:** **PENDING MANUAL EXECUTION BY OWNER** (Run `database_setup.sql` first, then `supabase/migrations/20261204_02_phase2_storefront.sql` in Supabase SQL Editor)
> **Last Updated:** 2026-12-04

---

## 1. Schema Overview & Design Rules

- **Primary Keys:** UUID (`gen_random_uuid()`) across all operational tables.
- **Monetary Amounts:** `NUMERIC(12,2)` (non-negative check constraints; historical snapshots on `orders`, `order_items`, `invoices`, `invoice_items`).
- **Timestamps:** `TIMESTAMPTZ` with `set_updated_at()` triggers on mutable tables.
- **Inventory Integrity:** `available_qty` is a PostgreSQL generated column (`on_hand_qty - reserved_qty`), constrained by `reserved_qty <= on_hand_qty`. All stock adjustments execute via atomic RPC `adjust_inventory_stock()`.
- **Security:** RLS is enabled on all 49 public tables. Anonymous/public access is denied by default. Permissions are verified via `SECURITY DEFINER` helpers (`is_active_admin()`, `is_super_admin()`, `has_permission(code)`).

---

## 2. Custom Enum Types (15)

`account_status`, `product_status`, `product_type`, `supplier_type`, `po_status`, `stock_movement_type`, `discount_type`, `order_status`, `payment_status`, `fulfilment_status`, `shipment_status`, `tax_supply_type`, `invoice_status`, `banner_position`, `notification_severity`.

---

## 3. Tables & Relationships (49 Tables)

### Auth & RBAC (5)
- `profiles` (`id` PK -> `auth.users`, `email`, `full_name`, `phone`, `avatar_url`, `is_admin`, `status`, `last_login_at`)
- `roles` (`id`, `code` UNIQUE: `SUPER_ADMIN`, `MANAGER`, `PRODUCT_MANAGER`, `ORDER_MANAGER`, `SUPPORT`, `name`, `description`, `is_system`)
- `permissions` (`id`, `code` UNIQUE — 29 granular codes, `module`, `description`)
- `role_permissions` (PK `(role_id, permission_id)`)
- `user_roles` (`id`, `user_id` -> `profiles`, `role_id` -> `roles`, `assigned_by`, `is_active`, UNIQUE `(user_id, role_id)`)

### Catalogue (8)
- `brands` (`id`, `name`, `slug` UNIQUE, `logo_path`, `logo_url`, `description`, `website_url`, `is_active`)
- `categories` (`id`, `parent_id` self-FK, `name`, `slug` UNIQUE, `description`, `image_path`, `image_url`, `sort_order`, `is_active`, `seo_title`, `seo_description`)
- `attribute_definitions` (`id`, `category_id` -> `categories`, `name`, `code`, `input_type`, `options` JSONB, `is_variant_dimension`, `is_required`, `sort_order`)
- `attribute_values` (`id`, `attribute_id` -> `attribute_definitions`, `value`, `display_label`, `swatch_hex`, `sort_order`)
- `products` (`id`, `name`, `slug` UNIQUE, `sku_prefix`, `short_description`, `description`, `brand_id`, `category_id`, `subcategory_id`, `tax_category_id`, `status`, `product_type`, `is_featured`, `is_new_arrival`, `is_bestseller`, `seo_title`, `seo_description`, `created_by`, `updated_by`, `archived_at`)
- `product_variants` (`id`, `product_id`, `sku` UNIQUE, `title`, `option_values` JSONB, `mrp`, `selling_price`, `sale_price`, `cost_price`, `discount_amount`, `discount_percent`, `price_valid_from`, `price_valid_until`, `weight_grams`, `is_default`, `is_active`)
- `product_images` (`id`, `product_id`, `variant_id`, `storage_path`, `public_url`, `alt_text`, `sort_order`, `is_primary`, `mime_type`, `file_size_bytes`)
- `product_attribute_values` (`id`, `product_id`, `attribute_id`, `attribute_value_id`, `custom_value`, UNIQUE `(product_id, attribute_id)`)

### Suppliers & Procurement (5)
- `suppliers` (`id`, `supplier_code` UNIQUE, `name`, `business_name`, `contact_person`, `email`, `phone`, `address_line1..2`, `city`, `state`, `pin_code`, `country`, `gstin`, `supplier_type`, `is_active`, `notes`)
- `supplier_contacts` (`id`, `supplier_id`, `name`, `role_title`, `email`, `phone`, `is_primary`)
- `supplier_products` (`id`, `supplier_id`, `product_id`, `variant_id`, `supplier_sku`, `last_cost_price`, `lead_time_days`, `is_preferred`)
- `purchase_orders` (`id`, `po_number` UNIQUE, `supplier_id`, `warehouse_id`, `status`, `order_date`, `expected_date`, `subtotal`, `tax_amount`, `total_amount`, `notes`, `created_by`)
- `purchase_order_items` (`id`, `purchase_order_id`, `variant_id`, `quantity_ordered`, `quantity_received`, `unit_cost`, `line_total`)

### Warehouse & Inventory (3)
- `warehouses` (`id`, `code` UNIQUE, `name`, `address_line1`, `city`, `state`, `pin_code`, `country`, `is_default`, `is_active`)
- `inventory` (`id`, `warehouse_id`, `variant_id`, `on_hand_qty`, `reserved_qty`, `available_qty` GENERATED, `damaged_qty`, `low_stock_threshold`, UNIQUE `(warehouse_id, variant_id)`)
- `stock_movements` (`id`, `inventory_id`, `warehouse_id`, `variant_id`, `movement_type`, `quantity_change`, `previous_on_hand`, `new_on_hand`, `previous_reserved`, `new_reserved`, `reason`, `reference_type`, `reference_id`, `created_by`, `created_at`)

### Customers (2)
- `customer_profiles` (`id`, `auth_user_id`, `customer_code` UNIQUE, `full_name`, `email`, `phone`, `status`, `notes`, `registered_at`)
- `customer_addresses` (`id`, `customer_id`, `label`, `recipient_name`, `phone`, `address_line1..2`, `landmark`, `city`, `state`, `pin_code`, `country`, `is_default_shipping`, `is_default_billing`)

### Orders (3)
- `orders` (`id`, `order_number` UNIQUE, `customer_id`, snapshot fields, `order_status`, `payment_status`, `fulfilment_status`, `payment_method_label`, `currency`, `subtotal`, `discount_total`, `tax_total`, `shipping_total`, `grand_total`, `coupon_code_snapshot`, `cancellation_reason`, `cancelled_at`, `placed_at`)
- `order_items` (`id`, `order_id`, `product_id`, `variant_id`, `sku_snapshot`, `product_name_snapshot`, `variant_title_snapshot`, `brand_name_snapshot`, `hsn_code_snapshot`, `quantity`, `mrp_snapshot`, `unit_price_snapshot`, `discount_amount`, `tax_rate_snapshot`, `tax_amount`, `line_total`)
- `order_status_history` (`id`, `order_id`, `status_category`, `previous_status`, `new_status`, `note`, `changed_by`, `created_at`)

### Taxes & Invoices (7)
- `tax_categories`, `tax_rates` (defaults `is_verified_by_tax_advisor = FALSE, is_active = FALSE`), `tax_configurations`, `invoices` (immutable once `status = 'issued'`), `invoice_items`, `invoice_tax_breakdowns`, `credit_notes`.

### Promotions & Coupons (5)
- `coupons`, `coupon_eligibility`, `coupon_redemptions`, `promotions`, `promotion_products`.

### Shipping (3)
- `shipping_zones`, `shipping_rules`, `shipments`.

### Content, Settings, Notifications, Audit & System (8)
- `banners`, `website_settings`, `app_settings` (`is_sensitive` flag protects restricted values), `notifications`, `notification_templates`, `admin_activity_logs`, `number_sequences`, `schema_migrations_info`.

---

## 4. Functions, Triggers & Storage

- **Triggers:** `on_auth_user_created` (`handle_new_auth_user`), `trg_profiles_protect_privileges`, `trg_categories_prevent_cycle`, `trg_categories_prevent_delete`, `trg_invoices_immutability`, plus 25 `set_updated_at()` triggers.
- **RPC Functions:** `get_my_admin_context()`, `adjust_inventory_stock(...)`, `log_admin_activity(...)`, `admin_assign_user_role(...)`, `next_sequence_number(...)`, `is_active_admin()`, `is_super_admin()`, `has_permission(code)`.
- **Storage Bucket:** Private `zovi-assets` bucket (`public = false`, `file_size_limit = 5242880` bytes, MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/avif`) with admin-only read/write/delete policies.
- **Seed Records (Non-Privileged Only):** 5 roles, 29 permissions + mappings, 7 confirmed main categories + 21 subcategories, 1 default unconfigured warehouse, 1 `website_settings` row, 1 unconfigured tax category & config, 6 `number_sequences`, and 1 `schema_migrations_info` row (`20261203_01_phase1_init`).

---

## 5. Phase 2 Migration Additions (`20261204_02_phase2_storefront.sql`)

- **New Tables:** `carts`, `cart_items`, `wishlists`, `wishlist_items`, `reviews` (`review_status`: `pending` | `approved` | `rejected`), `newsletter_subscribers`.
- **Altered Columns:** `orders.idempotency_key` (unique per `customer_id` when non-null).
- **Public Views:** `public_product_variants` (omits `cost_price`, aggregates `available_qty`), `public_product_rating_stats` (`average_rating`, `review_count` for approved reviews).
- **Triggers:** `trg_reviews_protect_moderation`, `trg_customer_profiles_protect`.
- **RPCs:** `ensure_customer_profile()`, `merge_guest_cart(p_items)`, `validate_checkout_summary(...)`, `place_customer_order(...)`, `submit_product_review(...)`.
- **Storage Updates:** `zovi-assets` bucket enabled for public storefront reads (`public = TRUE`, limit raised to `10485760` [10 MB]) with `SELECT` policy restricted to `products/%`, `categories/%`, `banners/%`, `brands/%` and write/delete strictly restricted to authorized admins.
