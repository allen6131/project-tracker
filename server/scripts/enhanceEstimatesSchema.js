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
  connectionString: config.DATABASE_URL,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Enhance estimate_items table to support material and service references
const enhanceEstimateItemsTable = async () => {
  const query = `
    -- Add columns to track if item is from materials/services catalog
    ALTER TABLE estimate_items 
    ADD COLUMN IF NOT EXISTS item_type VARCHAR(20) DEFAULT 'custom' CHECK (item_type IN ('custom', 'material', 'service')),
    ADD COLUMN IF NOT EXISTS catalog_material_id INTEGER REFERENCES global_materials_catalog(id),
    ADD COLUMN IF NOT EXISTS service_id INTEGER REFERENCES services(id),
    ADD COLUMN IF NOT EXISTS unit VARCHAR(50) DEFAULT 'each',
    ADD COLUMN IF NOT EXISTS notes TEXT;

    -- Add indexes for performance
    CREATE INDEX IF NOT EXISTS idx_estimate_items_catalog_material ON estimate_items(catalog_material_id);
    CREATE INDEX IF NOT EXISTS idx_estimate_items_service ON estimate_items(service_id);
    CREATE INDEX IF NOT EXISTS idx_estimate_items_type ON estimate_items(item_type);
  `;

  try {
    await pool.query(query);
    console.log('estimate_items table enhanced successfully.');
  } catch (error) {
    console.error('Error enhancing estimate_items table:', error);
  }
};

// Create estimate_materials table for tracking materials used in estimates
const createEstimateMaterialsTable = async () => {
  const query = `
    CREATE TABLE IF NOT EXISTS estimate_materials (
      id SERIAL PRIMARY KEY,
      estimate_id INTEGER NOT NULL REFERENCES estimates(id) ON DELETE CASCADE,
      catalog_material_id INTEGER REFERENCES global_materials_catalog(id),
      description TEXT NOT NULL,
      quantity DECIMAL(10,2) DEFAULT 1.00,
      unit VARCHAR(50) DEFAULT 'each',
      unit_cost DECIMAL(10,2) DEFAULT 0.00,
      total_cost DECIMAL(10,2) DEFAULT 0.00,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_estimate_materials_estimate ON estimate_materials(estimate_id);
    CREATE INDEX IF NOT EXISTS idx_estimate_materials_catalog ON estimate_materials(catalog_material_id);
  `;

  try {
    await pool.query(query);
    console.log('estimate_materials table created successfully.');
  } catch (error) {
    console.error('Error creating estimate_materials table:', error);
  }
};

// Create estimate_services table for tracking services used in estimates
const createEstimateServicesTable = async () => {
  const query = `
    CREATE TABLE IF NOT EXISTS estimate_services (
      id SERIAL PRIMARY KEY,
      estimate_id INTEGER NOT NULL REFERENCES estimates(id) ON DELETE CASCADE,
      service_id INTEGER REFERENCES services(id),
      description TEXT NOT NULL,
      quantity DECIMAL(10,2) DEFAULT 1.00,
      unit VARCHAR(50) DEFAULT 'hour',
      unit_rate DECIMAL(10,2) DEFAULT 0.00,
      total_cost DECIMAL(10,2) DEFAULT 0.00,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_estimate_services_estimate ON estimate_services(estimate_id);
    CREATE INDEX IF NOT EXISTS idx_estimate_services_service ON estimate_services(service_id);
  `;

  try {
    await pool.query(query);
    console.log('estimate_services table created successfully.');
  } catch (error) {
    console.error('Error creating estimate_services table:', error);
  }
};

async function enhanceEstimatesSchema() {
  try {
    console.log('Starting estimate schema enhancement...');
    
    await enhanceEstimateItemsTable();
    await createEstimateMaterialsTable();
    await createEstimateServicesTable();
    
    console.log('Estimate schema enhancement completed successfully!');
  } catch (error) {
    console.error('Error enhancing estimate schema:', error);
  } finally {
    await pool.end();
  }
}

// Run if called directly
if (require.main === module) {
  enhanceEstimatesSchema();
}

module.exports = {
  enhanceEstimatesSchema,
  enhanceEstimateItemsTable,
  createEstimateMaterialsTable,
  createEstimateServicesTable
};

