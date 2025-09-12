const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Add payment fields to change_orders table
const addPaymentFieldsToChangeOrders = async () => {
  const fields = [
    'payment_status VARCHAR(50) DEFAULT NULL',
    'payment_method VARCHAR(50) DEFAULT NULL',
    'paid_date DATE DEFAULT NULL',
    'payment_intent_id VARCHAR(255) DEFAULT NULL',
    'stripe_session_id VARCHAR(255) DEFAULT NULL'
  ];

  console.log('Adding payment fields to change_orders table...');

  for (const field of fields) {
    const columnName = field.split(' ')[0];
    try {
      await pool.query(`ALTER TABLE change_orders ADD COLUMN IF NOT EXISTS ${field};`);
      console.log(`✓ Added ${columnName} column to change_orders table (if it did not exist).`);
    } catch (error) {
      console.error(`✗ Error adding ${columnName} column to change_orders table:`, error);
    }
  }
};

// Update change_orders status constraint to include 'paid'
const updateChangeOrderStatusConstraint = async () => {
  try {
    console.log('Updating change_orders status constraint to include "paid"...');
    
    // Drop existing constraint
    await pool.query(`
      ALTER TABLE change_orders 
      DROP CONSTRAINT IF EXISTS change_orders_status_check;
    `);
    
    // Add new constraint with 'paid' status
    await pool.query(`
      ALTER TABLE change_orders 
      ADD CONSTRAINT change_orders_status_check 
      CHECK (status IN ('draft', 'sent', 'approved', 'rejected', 'cancelled', 'paid'));
    `);
    
    console.log('✓ Updated change_orders status constraint to include "paid" status.');
  } catch (error) {
    console.error('✗ Error updating change_orders status constraint:', error);
  }
};

// Main migration function
const runMigration = async () => {
  try {
    console.log('Starting change orders payment fields migration...');
    
    await addPaymentFieldsToChangeOrders();
    await updateChangeOrderStatusConstraint();
    
    console.log('✓ Change orders payment fields migration completed successfully!');
    
  } catch (error) {
    console.error('✗ Migration failed:', error);
  } finally {
    await pool.end();
  }
};

// Run migration if called directly
if (require.main === module) {
  runMigration();
}

module.exports = { addPaymentFieldsToChangeOrders, updateChangeOrderStatusConstraint };