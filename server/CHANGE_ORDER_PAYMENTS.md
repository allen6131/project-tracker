# Change Order Payment Support

## Problem
Change orders could not be marked as paid because the database schema and API endpoints did not support payment functionality.

## Solution
Added comprehensive payment support to change orders, including:

### Database Changes
- Added payment fields to `change_orders` table:
  - `payment_status` VARCHAR(50) - tracks payment status (e.g., 'succeeded', 'failed')
  - `payment_method` VARCHAR(50) - payment method used (e.g., 'manual', 'card', 'check')
  - `paid_date` DATE - date when payment was received
  - `payment_intent_id` VARCHAR(255) - Stripe payment intent ID (for future integration)
  - `stripe_session_id` VARCHAR(255) - Stripe session ID (for future integration)

- Updated status constraint to include 'paid' status:
  - Status options: 'draft', 'sent', 'approved', 'rejected', 'cancelled', 'paid'

### API Changes
1. **Updated PUT /api/change-orders/:id**
   - Added payment fields to allowed update fields
   - Auto-sets `paid_date` when status becomes 'paid'

2. **Added POST /api/change-orders/:id/mark-paid**
   - Dedicated endpoint for marking change orders as paid
   - Validates that change order is approved before allowing payment
   - Prevents duplicate payment marking
   - Supports payment method and notes
   - Automatically sets payment status, date, and method

### Usage
To mark a change order as paid:

```bash
POST /api/change-orders/{id}/mark-paid
Content-Type: application/json

{
  "payment_method": "check",
  "payment_notes": "Check #12345 received on 2024-01-15"
}
```

Or update status directly:
```bash
PUT /api/change-orders/{id}
Content-Type: application/json

{
  "status": "paid",
  "payment_method": "manual",
  "payment_notes": "Cash payment received"
}
```

### Migration
Run the migration script to add payment fields to existing installations:
```bash
node server/scripts/addPaymentFieldsToChangeOrders.js
```

### Requirements
- Change order must be in 'approved' status before it can be marked as paid
- Payment method is optional (defaults to 'manual')
- Payment notes are optional but recommended for record keeping

## Files Modified
- `server/routes/change-orders.js` - Added payment endpoint and validation
- `server/scripts/updateSchema.js` - Updated schema with payment fields
- `server/scripts/addPaymentFieldsToChangeOrders.js` - Migration script (created)