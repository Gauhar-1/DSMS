# Architecture Overview

## Tech Stack
- **Frontend**: Next.js 16 (App Router, Server Actions, React 19)
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Icons**: Lucide React
- **Backend**: Supabase (Postgres, RLS, Realtime, Auth)
- **Auth**: @supabase/ssr with cookie-based sessions (HttpOnly, Secure, SameSite=Lax)

## Folder Structure
```
src/
├── app/
│   ├── (auth)/
│   │   └── login/          # Login page
│   ├── admin/
│   │   ├── inventory/      # Realtime inventory dashboard
│   │   ├── movements/      # Audit trail / stock movement history
│   │   └── products/       # Product catalog CRUD
│   └── picker/             # Warehouse picker/loader interface
├── components/
│   ├── ui/                 # shadcn/ui base components
│   ├── sidebar.tsx         # Admin sidebar navigation
│   ├── header.tsx          # Top bar (user info, role badge, logout)
│   └── network-status.tsx  # Offline detection banner
├── lib/
│   ├── supabase/
│   │   ├── client.ts       # Browser Supabase client
│   │   ├── server.ts       # Server Supabase client
│   │   ├── middleware.ts   # Middleware Supabase client
│   │   └── types.ts        # Database TypeScript types
│   ├── audio-feedback.ts   # Web Audio API beep/buzz
│   ├── sanitize.ts         # Input sanitization (XSS prevention)
│   └── utils.ts            # cn() utility
└── middleware.ts            # RBAC route guard
```

## Data Flow Patterns
1. **Immutable Inventory Pattern**: All stock modifications go through `record_stock_movement()` RPC — never direct `UPDATE` on `store_inventory`.
2. **FIFO Batch Debit**: Outward movements automatically debit from oldest batch first.
3. **Idempotency**: Every stock movement carries a client-generated UUID key to prevent duplicates.
4. **Realtime CDC**: `store_inventory` and `stock_movements` publish changes via Supabase Realtime for live UI updates.

## Security
- **RLS**: Row Level Security on all tables. Admin has full CRUD; Picker has read-only + insert-via-RPC.
- **RBAC Middleware**: Next.js middleware intercepts all routes and enforces role-based access.
- **Anti-CSRF**: Origin header validation on POST requests.
- **XSS Prevention**: All user inputs sanitized before processing.
