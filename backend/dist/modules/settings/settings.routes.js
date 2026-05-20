"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settingsRoutes = settingsRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const audit_1 = require("../../utils/audit");
async function settingsRoutes(fastify) {
    // ==========================================
    // PUBLIC: Retrieve Current Settings
    // ==========================================
    fastify.get('/', async (request, reply) => {
        const res = await (0, db_1.query)('SELECT * FROM platform_settings LIMIT 1');
        if (res.rows.length === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Platform settings not configured' });
            return;
        }
        reply.send(res.rows[0]);
    });
    // ==========================================
    // SUPER_ADMIN: Modify Settings
    // ==========================================
    fastify.put('/', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('SUPER_ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const body = request.body;
        // Validate body
        if (body.paid_registration === undefined || !body.registration_fee || !body.bank_name || !body.account_name || !body.account_number) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing settings configuration fields' });
            return;
        }
        // Get current setting for audit
        const currentRes = await (0, db_1.query)('SELECT * FROM platform_settings LIMIT 1');
        const oldSettings = currentRes.rows.length > 0 ? currentRes.rows[0] : null;
        let res;
        if (oldSettings) {
            // Update existing setting
            res = await (0, db_1.query)(`UPDATE platform_settings 
         SET paid_registration = $1, registration_fee = $2, bank_name = $3, account_name = $4, account_number = $5, updated_by = $6, updated_at = CURRENT_TIMESTAMP
         WHERE id = $7 RETURNING *`, [
                body.paid_registration,
                body.registration_fee,
                body.bank_name,
                body.account_name,
                body.account_number,
                admin.id,
                oldSettings.id,
            ]);
        }
        else {
            // Insert first setting if missing
            res = await (0, db_1.query)(`INSERT INTO platform_settings (paid_registration, registration_fee, bank_name, account_name, account_number, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [
                body.paid_registration,
                body.registration_fee,
                body.bank_name,
                body.account_name,
                body.account_number,
                admin.id,
            ]);
        }
        const newSettings = res.rows[0];
        // Log the change
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'SETTINGS_UPDATE',
            entityAffected: 'platform_settings',
            previousValue: oldSettings,
            newValue: newSettings,
            ipAddress: request.ip,
        });
        reply.send(newSettings);
    });
}
