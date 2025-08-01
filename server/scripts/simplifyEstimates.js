const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function simplifyEstimates() {
  const client = await pool.connect();
  
  try {
    console.log('Starting estimates simplification...');
    
    // Begin transaction
    await client.query('BEGIN');
    
    // 1. Drop estimate_items table if it exists
    console.log('Dropping estimate_items table...');
    await client.query('DROP TABLE IF EXISTS estimate_items CASCADE');
    
    // 2. Create backup of estimates table
    console.log('Creating backup of estimates table...');
    await client.query('CREATE TABLE estimates_backup AS SELECT * FROM estimates');
    
    // 3. Add project_id column if it doesn't exist
    console.log('Adding project_id column...');
    await client.query(`
      ALTER TABLE estimates 
      ADD COLUMN IF NOT EXISTS project_id INTEGER
    `);
    
    // 4. Add document_path column
    console.log('Adding document_path column...');
    await client.query(`
      ALTER TABLE estimates 
      ADD COLUMN IF NOT EXISTS document_path TEXT
    `);
    
    // 5. Update estimates without project_id to use customer_id to find a project
    console.log('Updating estimates without project_id...');
    await client.query(`
      UPDATE estimates 
      SET project_id = (
        SELECT p.id 
        FROM projects p 
        WHERE p.customer_id = estimates.customer_id 
        LIMIT 1
      )
      WHERE project_id IS NULL 
      AND customer_id IS NOT NULL
    `);
    
    // 6. Set project_id to NULL for estimates that don't have a matching project
    console.log('Setting project_id to NULL for estimates without matching projects...');
    await client.query(`
      UPDATE estimates 
      SET project_id = NULL
      WHERE project_id IS NULL
    `);
    
    // 7. Make project_id NOT NULL and add constraint
    console.log('Making project_id NOT NULL...');
    await client.query(`
      ALTER TABLE estimates 
      ALTER COLUMN project_id SET NOT NULL
    `);
    
    // 8. Remove customer-specific columns
    console.log('Removing customer-specific columns...');
    await client.query(`
      ALTER TABLE estimates 
      DROP COLUMN IF EXISTS customer_id,
      DROP COLUMN IF EXISTS customer_name,
      DROP COLUMN IF EXISTS customer_email,
      DROP COLUMN IF EXISTS customer_phone,
      DROP COLUMN IF EXISTS customer_address
    `);
    
    // 9. Remove complex pricing columns
    console.log('Removing complex pricing columns...');
    await client.query(`
      ALTER TABLE estimates 
      DROP COLUMN IF EXISTS subtotal,
      DROP COLUMN IF EXISTS tax_rate,
      DROP COLUMN IF EXISTS tax_amount,
      DROP COLUMN IF EXISTS valid_until
    `);
    
    // 10. Update status constraint
    console.log('Updating status constraint...');
    await client.query(`
      ALTER TABLE estimates 
      DROP CONSTRAINT IF EXISTS estimates_status_check
    `);
    
    await client.query(`
      ALTER TABLE estimates 
      ADD CONSTRAINT estimates_status_check 
      CHECK (status IN ('draft', 'sent', 'approved', 'rejected'))
    `);
    
    // 11. Add foreign key constraint
    console.log('Adding foreign key constraint...');
    await client.query(`
      ALTER TABLE estimates 
      ADD CONSTRAINT fk_estimates_project_id 
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    `);
    
    // 12. Add indexes for better performance
    console.log('Adding indexes...');
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_estimates_project_id ON estimates(project_id)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_estimates_status ON estimates(status)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_estimates_created_at ON estimates(created_at)
    `);
    
    // Commit transaction
    await client.query('COMMIT');
    
    console.log('Estimates simplification completed successfully!');
    console.log('Backup table "estimates_backup" created with original data.');
    
  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error simplifying estimates:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the script
simplifyEstimates()
  .then(() => {
    console.log('Script completed successfully');
    pool.end();
  })
  .catch((error) => {
    console.error('Failed to simplify estimates:', error);
    pool.end();
    process.exit(1);
  }); 