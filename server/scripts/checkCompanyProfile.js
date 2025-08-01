const { Pool } = require('pg');

// Try to load config.js, fall back to config.example.js
let config;
try {
  config = require('../config.js');
} catch (error) {
  config = require('../config.example.js');
}

const pool = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function checkCompanyProfile() {
  try {
    console.log('🔍 Checking company profile data...');
    
    // Check if company_profiles table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'company_profiles'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ company_profiles table does not exist!');
      return;
    }
    
    console.log('✅ company_profiles table exists');
    
    // Check company profile data
    const result = await pool.query('SELECT * FROM company_profiles ORDER BY id DESC LIMIT 1');
    
    if (result.rows.length === 0) {
      console.log('❌ No company profile data found!');
      console.log('📝 Creating default company profile...');
      
      await pool.query(`
        INSERT INTO company_profiles (company_name, footer_text)
        VALUES ('AmpTrack', 'Thank you for your business!')
      `);
      
      console.log('✅ Default company profile created');
    } else {
      const profile = result.rows[0];
      console.log('📊 Company profile data found:');
      console.log('   Company Name:', profile.company_name || 'NOT SET');
      console.log('   Address:', profile.address || 'NOT SET');
      console.log('   City:', profile.city || 'NOT SET');
      console.log('   State:', profile.state || 'NOT SET');
      console.log('   Postal Code:', profile.postal_code || 'NOT SET');
      console.log('   Country:', profile.country || 'NOT SET');
      console.log('   Phone:', profile.phone || 'NOT SET');
      console.log('   Email:', profile.email || 'NOT SET');
      console.log('   Website:', profile.website || 'NOT SET');
      console.log('   Logo URL:', profile.logo_url || 'NOT SET');
      console.log('   Footer Text:', profile.footer_text || 'NOT SET');
    }
    
  } catch (error) {
    console.error('❌ Error checking company profile:', error);
  } finally {
    await pool.end();
  }
}

checkCompanyProfile(); 