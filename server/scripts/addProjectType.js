const { Pool } = require('pg');

// Try to load config.js, fall back to config.example.js
let config;
try {
  config = require('../config.js');
} catch (error) {
  console.log('config.js not found, using example config');
  config = require('../config.example.js');
}

const pool = new Pool({
  connectionString: config.DATABASE_URL || process.env.DATABASE_URL,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function addProjectType() {
  try {
    console.log('Adding project_type column to projects table...');
    
    // Check if column already exists
    const checkColumn = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'projects' 
      AND column_name = 'project_type'
    `);
    
    if (checkColumn.rows.length > 0) {
      console.log('project_type column already exists, skipping...');
      return;
    }
    
    // Add project_type column with default value 'custom-work'
    await pool.query(`
      ALTER TABLE projects 
      ADD COLUMN project_type VARCHAR(50) DEFAULT 'custom-work'
    `);
    
    console.log('project_type column added successfully');
    
    // Update existing projects to have the default value
    await pool.query(`
      UPDATE projects 
      SET project_type = 'custom-work' 
      WHERE project_type IS NULL
    `);
    
    console.log('Existing projects updated with default project_type');
    
    // Add check constraint to ensure only valid values
    await pool.query(`
      ALTER TABLE projects 
      ADD CONSTRAINT check_project_type 
      CHECK (project_type IN ('custom-work', 'service-call'))
    `);
    
    console.log('Check constraint added for project_type');
    
  } catch (error) {
    console.error('Error adding project_type column:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run if called directly
if (require.main === module) {
  addProjectType()
    .then(() => {
      console.log('Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = addProjectType;