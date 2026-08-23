# Project Status & Roadmap

## Phase 1: Store Inventory Management MVP

### Milestone 1: Database Schema & Supabase RPCs ✅
- [x] ENUM types: `user_role`, `unit_of_measure`, `movement_type`
- [x] `profiles` table with auto-create trigger on auth.users INSERT
- [x] `products` table with auto-generated internal barcode (sequence)
- [x] `store_inventory` table with CHECK constraint (current_stock >= 0)
- [x] `inventory_batches` table with FIFO indexing
- [x] `stock_movements` immutable ledger with idempotency_key UNIQUE
- [x] `record_stock_movement()` atomic RPC (row locks, FIFO, fractional validation)
- [x] RLS policies (admin: full CRUD, picker: read + insert via RPC)
- [x] Supabase Realtime enabled on store_inventory + stock_movements

### Milestone 2: Admin Dashboard ✅
- [x] Admin layout with sidebar navigation
- [x] Realtime inventory table (search, filter by category/UOM/stock status)
- [x] Barcode/QR label generator modal (Code128 + QR, print support)
- [x] Stock adjustment modal (mandatory reason code, UOM-aware input, idempotency)
- [x] Stock movements audit trail page (realtime feed, filterable)
- [x] Real-Time Live Activity Feed Sidebar (subscribes to stock_movements)
- [x] Product catalog CRUD page (create, edit)

### Milestone 3: Picker/Loader Interface ✅
- [x] Mobile-optimized layout (no sidebar)
- [x] Hardware barcode scanner listener (keyboard events, Bluetooth compatible)
- [x] Camera barcode scanner toggle (html5-qrcode)
- [x] High-contrast product card (stock, bin, UOM, FIFO batch alert, expiry warning)
- [x] Quick action buttons: Inward, Pick, Damage
- [x] UOM-aware quantity input (integer for pieces/boxes, decimal for meters/kg)
- [x] Client-side idempotency UUID per action
- [x] Search Bar and Paginated/Virtualized Catalog List (Mode B)
- [x] Bottom Drawer Modal for Stock Actions (shadcn/ui Sheet)
- [x] Sign Out server action integration in Picker Header

### Milestone 4: Audio/Vibration Feedback & Offline Network Alert ✅
- [x] Web Audio API: success beep (high-pitch) + error buzz (double low-tone)
- [x] Vibration API feedback
- [x] Offline detection banner (disables action buttons)
- [x] useOnlineStatus hook

### Infrastructure ✅
- [x] Next.js 16 App Router + TypeScript
- [x] Tailwind CSS v4 + shadcn/ui (base-ui)
- [x] Supabase SSR cookie-based auth
- [x] RBAC middleware (admin/picker route protection)
- [x] Anti-CSRF origin check on Server Actions
- [x] Input sanitization (XSS prevention)
- [x] Login page with role-based redirect

### Milestone 5: Staff Provisioning & Access Management ✅
- [x] `is_active` column in `profiles` and trigger to sync to `auth.users`
- [x] `record_stock_movement` active check
- [x] Service Role Client for admin functions
- [x] Admin Staff Table with block/unblock and role updates
- [x] "Add New Staff Member" modal
- [x] Deactivated account edge routing and login banner

## Next Steps
- [ ] Phase 2: Order Management & Dispatch Tracking
- [ ] Phase 3: Purchase Order & Distributor Integration
- [ ] Phase 4: Analytics Dashboard & Reporting

### Architecture & Maturity ✅
- [x] Service Layer Pattern (AuthService, InventoryService)
- [x] Vitest Integration Testing Suite Setup
- [x] Realistic Database Seeding (`seed.sql`)