import fs from 'fs';
import path from 'path';
import { pool } from './index';
import bcrypt from 'bcryptjs';

async function initDatabase() {
  console.log('Connecting to PostgreSQL database...');
  try {
    const schemaPath = path.join(__dirname, '../../../schema.sql');
    if (!fs.existsSync(schemaPath)) {
      throw new Error(`Schema file not found at ${schemaPath}`);
    }

    console.log('Reading schema.sql...');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    console.log('Executing schema.sql on database pool...');
    await pool.query(sql);

    console.log('Seeding administrative users (OVERSEER, SUPER_ADMIN, ADMIN)...');
    
    // Hash passwords securely using bcryptjs
    const overseerHash = await bcrypt.hash('OverseerSecure2026!', 10);
    const superAdminHash = await bcrypt.hash('SuperAdminSecure2026!', 10);
    const adminHash = await bcrypt.hash('AdminSecure2026!', 10);

    // Insert seeded users
    await pool.query(`
      INSERT INTO users (email, phone_number, password_hash, role, full_name, is_active)
      VALUES 
        ('overseer@groundnut.gov.ng', '08000000001', $1, 'OVERSEER', 'National Overseer', TRUE),
        ('superadmin@groundnut.gov.ng', '08000000002', $2, 'SUPER_ADMIN', 'National Super Admin', TRUE),
        ('admin@groundnut.gov.ng', '08000000003', $3, 'ADMIN', 'Registry Administrator', TRUE)
      ON CONFLICT (email) DO NOTHING
    `, [overseerHash, superAdminHash, adminHash]);

    console.log('====================================================');
    console.log('DATABASE SCHEMA, BANK DETAILS, AND ADMIN SEEDS APPLIED SUCCESSFULLY!');
    console.log('====================================================');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

initDatabase();
