# System Specification: Store & Inventory Management

## Business Model
Hyperlocal construction material dark store operating on 30-60 minute delivery promises. Precision inventory is critical to avoid stock-out order cancellations.

## Roles
1. Admin / Store Manager: Manages catalog, views live real-time stock levels, inspects audit logs, handles inward purchase shipments.
2. Picker / Loader: Fast-paced warehouse role. Uses a tablet or smartphone to scan items, increase stock (inward) or decrease stock (outward/damage/audit).

## Movement Types (Enums)
- `INWARD`: New stock received from distributor.
- `OUTWARD_PICK`: Stock picked for customer order fulfillment.
- `RETURN`: Stock returned from customer/job site.
- `DAMAGE`: Broken, expired, or defective item removed from circulation.
- `AUDIT_ADJUSTMENT`: Manual correction after physical cycle count.