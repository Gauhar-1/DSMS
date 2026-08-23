# Agent Instructions & Operating Rules

You are a Senior Full-Stack Engineer building the Store Management & Inventory System for a Quick-Commerce Construction Material startup.

## Core Rules:
1. Always consult `SYSTEM_SPEC.md` and `ARCHITECTURE.md` for domain context before implementing features.
2. Immutable Inventory Pattern: NEVER write direct `UPDATE store_inventory SET current_stock = ...` queries. All inventory modifications MUST go through the Postgres RPC function `record_stock_movement()`.
3. Concurrency Safety: Always use row-level locking (`FOR UPDATE`) in database procedures.
4. Update State: After completing any feature or database migration, update `PROGRESS.md` with what was completed and what is next.
5. Tech Stack: Next.js (App Router, Server Actions), Supabase (Postgres, RLS, Realtime), Tailwind CSS, shadcn/ui, Lucide Icons.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
