const { Pool } = require('pg');

// Try to load config.js, fall back to config.example.js
let config;
try {
  config = require('../config.js');
} catch (error) {
  config = require('../config.example.js');
}

const pool = new Pool({
  connectionString: config.DATABASE_URL || process.env.DATABASE_URL,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function fixEstimatesSchema() {
  const client = await pool.connect();
  
  try {
    console.log('Fixing estimates table schema...');
    
    // Begin transaction
    await client.query('BEGIN');
    
    // Check if customer_id column exists
    const checkCustomerIdColumn = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'estimates' AND column_name = 'customer_id'
    `);
    
    if (checkCustomerIdColumn.rows.length > 0) {
      console.log('Customer-related columns found. Removing them...');
      
      // Add project_id column if it doesn't exist
      await client.query(`
        ALTER TABLE estimates 
        ADD COLUMN IF NOT EXISTS project_id INTEGER
      `);
      
      // Update estimates without project_id to use customer_id to find a project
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
      
      // Remove customer-specific columns
      await client.query(`
        ALTER TABLE estimates 
        DROP COLUMN IF EXISTS customer_id CASCADE,
        DROP COLUMN IF EXISTS customer_name CASCADE,
        DROP COLUMN IF EXISTS customer_email CASCADE,
        DROP COLUMN IF EXISTS customer_phone CASCADE,
        DROP COLUMN IF EXISTS customer_address CASCADE
      `);
      
      // Remove complex pricing columns if they exist
      await client.query(`
        ALTER TABLE estimates 
        DROP COLUMN IF EXISTS subtotal CASCADE,
        DROP COLUMN IF EXISTS tax_rate CASCADE,
        DROP COLUMN IF EXISTS tax_amount CASCADE,
        DROP COLUMN IF EXISTS valid_until CASCADE
      `);
      
      console.log('Removed customer-related columns');
    }
    
    // Ensure project_id is NOT NULL
    await client.query(`
      ALTER TABLE estimates 
      ALTER COLUMN project_id SET NOT NULL
    `);
    
    // Add document_path column if it doesn't exist
    await client.query(`
      ALTER TABLE estimates 
      ADD COLUMN IF NOT EXISTS document_path TEXT
    `);
    
    // Add pdf_path column if it doesn't exist
    await client.query(`
      ALTER TABLE estimates 
      ADD COLUMN IF NOT EXISTS pdf_path TEXT
    `);
    
    // Update status constraint
    await client.query(`
      ALTER TABLE estimates 
      DROP CONSTRAINT IF EXISTS estimates_status_check
    `);
    
    await client.query(`
      ALTER TABLE estimates 
      ADD CONSTRAINT estimates_status_check 
      CHECK (status IN ('draft', 'sent', 'approved', 'rejected'))
    `);
    
    // Add foreign key constraint
    await client.query(`
      ALTER TABLE estimates 
      DROP CONSTRAINT IF EXISTS fk_estimates_project_id
    `);
    
    await client.query(`
      ALTER TABLE estimates 
      ADD CONSTRAINT fk_estimates_project_id 
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    `);
    
    // Add indexes for better performance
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
    
    console.log('Estimates schema fixed successfully!');
    
  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error fixing estimates schema:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the script
fixEstimatesSchema()
  .then(() => {
    console.log('Schema fix completed successfully');
    pool.end();
  })
  .catch((error) => {
    console.error('Failed to fix estimates schema:', error);
    pool.end();
    process.exit(1);
  }); 