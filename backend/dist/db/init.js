"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const index_1 = require("./index");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
async function initDatabase() {
    console.log('Connecting to PostgreSQL database...');
    try {
        const schemaPath = path_1.default.join(__dirname, '../../../schema.sql');
        if (!fs_1.default.existsSync(schemaPath)) {
            throw new Error(`Schema file not found at ${schemaPath}`);
        }
        console.log('Reading schema.sql...');
        const sql = fs_1.default.readFileSync(schemaPath, 'utf8');
        console.log('Executing schema.sql on database pool...');
        await index_1.pool.query(sql);
        console.log('Seeding administrative users (OVERSEER, SUPER_ADMIN, ADMIN)...');
        // Hash passwords securely using bcryptjs
        const overseerHash = await bcryptjs_1.default.hash('OverseerSecure2026!', 10);
        const superAdminHash = await bcryptjs_1.default.hash('SuperAdminSecure2026!', 10);
        const adminHash = await bcryptjs_1.default.hash('AdminSecure2026!', 10);
        // Insert seeded users
        await index_1.pool.query(`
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
    }
    catch (error) {
        console.error('Failed to initialize database:', error);
        process.exit(1);
    }
    finally {
        await index_1.pool.end();
        process.exit(0);
    }
}
initDatabase();
