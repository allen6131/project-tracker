const { Pool } = require('pg');

// Try to load config.js, fall back to config.example.js
let config;
try {
  config = require('../config.js');
} catch (error) {
  console.log('config.js not found, using example config. Please create config.js from config.example.js');
  config = require('../config.example.js');
}

const pool = new Pool({
  connectionString: config.DATABASE_URL || process.env.DATABASE_URL,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function addCustomStatuses() {
  try {
    console.log('Adding custom statuses support to company profiles...');
    
    // Check if custom_statuses column already exists
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'company_profiles' AND column_name = 'custom_statuses'
    `);
    
    if (columnCheck.rows.length === 0) {
      // Add custom_statuses column to company_profiles table
      await pool.query(`
        ALTER TABLE company_profiles 
        ADD COLUMN custom_statuses JSONB DEFAULT '["bidding", "started", "active", "done"]'::jsonb
      `);
      console.log('✅ Added custom_statuses column to company_profiles table');
      
      // Update existing company profiles with default statuses
      await pool.query(`
        UPDATE company_profiles 
        SET custom_statuses = '["bidding", "started", "active", "done"]'::jsonb 
        WHERE custom_statuses IS NULL
      `);
      console.log('✅ Updated existing company profiles with default statuses');
    } else {
      console.log('ℹ️  custom_statuses column already exists');
    }
    
    // Remove the rigid CHECK constraint on projects.status to allow dynamic statuses
    console.log('Removing rigid project status constraint...');
    
    await pool.query(`
      ALTER TABLE projects 
      DROP CONSTRAINT IF EXISTS projects_status_check
    `);
    console.log('✅ Removed rigid project status constraint');
    
    // Add a basic constraint that just ensures status is not empty
    await pool.query(`
      ALTER TABLE projects 
      ADD CONSTRAINT projects_status_not_empty 
      CHECK (status IS NOT NULL AND status != '')
    `);
    console.log('✅ Added basic project status constraint (not empty)');
    
    // Create index on custom_statuses for better performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_company_profiles_custom_statuses 
      ON company_profiles USING GIN (custom_statuses)
    `);
    console.log('✅ Added index on custom_statuses column');
    
    console.log('🎉 Migration completed successfully!');
    console.log('');
    console.log('📋 What changed:');
    console.log('   • Added custom_statuses JSONB field to company_profiles table');
    console.log('   • Set default statuses: ["bidding", "started", "active", "done"]');
    console.log('   • Removed rigid CHECK constraint on projects.status');
    console.log('   • Added basic constraint to ensure status is not empty');
    console.log('   • Added GIN index for better performance');
    console.log('');
    console.log('✨ Companies can now define their own project statuses!');
    
  } catch (error) {
    console.error('❌ Error in migration:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the migration
addCustomStatuses();