const { Client } = require('pg');

// Try to load config.js, fall back to config.example.js
let config;
try {
  config = require('../config.js');
} catch (error) {
  config = require('../config.example.js');
}

async function addPdfPathColumns() {
  const databaseUrl = config.DATABASE_URL || process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('DATABASE_URL not configured properly');
    console.error('Please set DATABASE_URL environment variable or create config.js file');
    return;
  }
  
  const client = new Client({
    connectionString: databaseUrl,
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Add pdf_path column to estimates table
    try {
      await client.query(`
        ALTER TABLE estimates 
        ADD COLUMN IF NOT EXISTS pdf_path TEXT;
      `);
      console.log('Added pdf_path column to estimates table');
    } catch (error) {
      console.log('pdf_path column already exists in estimates table or error:', error.message);
    }

    // Add pdf_path column to invoices table
    try {
      await client.query(`
        ALTER TABLE invoices 
        ADD COLUMN IF NOT EXISTS pdf_path TEXT;
      `);
      console.log('Added pdf_path column to invoices table');
    } catch (error) {
      console.log('pdf_path column already exists in invoices table or error:', error.message);
    }

    console.log('Database schema updated successfully');

  } catch (error) {
    console.error('Error updating database schema:', error);
  } finally {
    await client.end();
  }
}

// Run the migration
addPdfPathColumns().catch(console.error); 