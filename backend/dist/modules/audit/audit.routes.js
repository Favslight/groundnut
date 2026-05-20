"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditRoutes = auditRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const audit_1 = require("../../utils/audit");
async function auditRoutes(fastify) {
    // ==========================================
    // SUPER_ADMIN: Get global audit logs
    // ==========================================
    fastify.get('/logs', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('SUPER_ADMIN')] }, async (request, reply) => {
        const sql = `
      SELECT a.*, u.full_name as user_name, u.role as user_role, u.phone_number as user_phone
      FROM audit_logs a
      LEFT JOIN users u ON a.performed_by = u.id
      ORDER BY a.timestamp DESC
      LIMIT 200
    `;
        const res = await (0, db_1.query)(sql);
        reply.send(res.rows);
    });
    // ==========================================
    // ADMIN: Get admin actions registry
    // ==========================================
    fastify.get('/admin-actions', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const sql = `
      SELECT aa.*, admin.full_name as admin_name, target.full_name as target_name
      FROM admin_actions aa
      JOIN users admin ON aa.admin_id = admin.id
      LEFT JOIN users target ON aa.target_user_id = target.id
      ORDER BY aa.created_at DESC
      LIMIT 100
    `;
        const res = await (0, db_1.query)(sql);
        reply.send(res.rows);
    });
    // ==========================================
    // OVERSEER ONLY: Toggle User Active Status
    // ==========================================
    fastify.post('/override/user-status', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireExactRole)(['OVERSEER'])] }, async (request, reply) => {
        const overseer = request.user;
        const body = request.body;
        if (!body.userId || body.is_active === undefined) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing userId or is_active parameter' });
            return;
        }
        const currentRes = await (0, db_1.query)('SELECT is_active, full_name, role FROM users WHERE id = $1', [body.userId]);
        if (currentRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'User not found' });
            return;
        }
        const targetUser = currentRes.rows[0];
        // Overseer cannot deactivate themselves
        if (body.userId === overseer.id) {
            reply.status(400).send({ error: 'Bad Request', message: 'You cannot toggle your own active status' });
            return;
        }
        await (0, db_1.query)('UPDATE users SET is_active = $1 WHERE id = $2', [body.is_active, body.userId]);
        await (0, audit_1.logAudit)({
            performedBy: overseer.id,
            actionType: 'OVERSEER_USER_STATUS_OVERRIDE',
            entityAffected: 'users',
            previousValue: { id: body.userId, is_active: targetUser.is_active },
            newValue: { id: body.userId, is_active: body.is_active },
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: overseer.id,
            actionDetails: `OVERSEER OVERRIDE: ${body.is_active ? 'Activated' : 'Deactivated'} user "${targetUser.full_name}" (Role: ${targetUser.role}).`,
            targetUserId: body.userId,
        });
        reply.send({ message: `User status updated to ${body.is_active ? 'Active' : 'Inactive'} successfully` });
    });
    // ==========================================
    // OVERSEER ONLY: Impersonate any user (Admin/Farmer)
    // ==========================================
    fastify.post('/override/impersonate', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireExactRole)(['OVERSEER'])] }, async (request, reply) => {
        const overseer = request.user;
        const body = request.body;
        if (!body.userId) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing userId' });
            return;
        }
        const userRes = await (0, db_1.query)('SELECT id, email, phone_number, role, full_name FROM users WHERE id = $1', [body.userId]);
        if (userRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'User to impersonate not found' });
            return;
        }
        const targetUser = userRes.rows[0];
        // Generate token representing the target user
        const token = fastify.jwt.sign({
            id: targetUser.id,
            email: targetUser.email,
            phone_number: targetUser.phone_number,
            role: targetUser.role,
            full_name: targetUser.full_name,
        });
        await (0, audit_1.logAudit)({
            performedBy: overseer.id,
            actionType: 'OVERSEER_USER_IMPERSONATION',
            entityAffected: 'users',
            newValue: { impersonated_user_id: targetUser.id, name: targetUser.full_name },
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: overseer.id,
            actionDetails: `OVERSEER OVERRIDE: Impersonated user "${targetUser.full_name}" (Role: ${targetUser.role}). Generated debug session token.`,
            targetUserId: targetUser.id,
        });
        reply.send({
            message: `Impersonation successful. Retoken signed for: ${targetUser.full_name}`,
            token,
            user: targetUser,
        });
    });
    // ==========================================
    // OVERSEER ONLY: Undo Payment Operation
    // ==========================================
    fastify.post('/override/undo-payment', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireExactRole)(['OVERSEER'])] }, async (request, reply) => {
        const overseer = request.user;
        const body = request.body;
        if (!body.paymentId) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing paymentId' });
            return;
        }
        const client = await (0, db_1.getTransactionClient)();
        try {
            await client.begin();
            const payRes = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [body.paymentId]);
            if (payRes.rowCount === 0) {
                await client.rollback();
                reply.status(404).send({ error: 'Not Found', message: 'Payment record not found' });
                return;
            }
            const payment = payRes.rows[0];
            const farmerRes = await client.query('SELECT * FROM farmers WHERE id = $1', [payment.farmer_id]);
            const farmer = farmerRes.rows[0];
            // 1. Reset payment state back to PENDING
            await client.query(`UPDATE payments 
         SET status = 'PENDING', approved_by = NULL, approved_at = NULL, rejection_reason = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`, [body.paymentId]);
            // 2. Reset farmer state back to PENDING_APPROVAL and wipe farmer_id
            await client.query(`UPDATE farmers 
         SET status = 'PAYMENT_PENDING_APPROVAL', farmer_id = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`, [payment.farmer_id]);
            await client.commit();
            await (0, audit_1.logAudit)({
                performedBy: overseer.id,
                actionType: 'OVERSEER_UNDO_PAYMENT',
                entityAffected: 'payments',
                previousValue: { status: payment.status, farmer_status: farmer.status, farmer_id: farmer.farmer_id },
                newValue: { status: 'PENDING', farmer_status: 'PAYMENT_PENDING_APPROVAL', farmer_id: null },
                ipAddress: request.ip,
            });
            await (0, audit_1.logAdminAction)({
                adminId: overseer.id,
                actionDetails: `OVERSEER OVERRIDE: Undid review operations on payment reference "${payment.payment_reference}". Reset farmer profile state back to PENDING_APPROVAL.`,
                targetUserId: farmer.user_id,
            });
            reply.send({ message: 'Payment review state successfully undone. Farmer is reset to pending.' });
        }
        catch (err) {
            await client.rollback();
            throw err;
        }
        finally {
            client.release();
        }
    });
    // ==========================================
    // OVERSEER ONLY: Delete User account completely
    // ==========================================
    fastify.post('/override/delete-user', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireExactRole)(['OVERSEER'])] }, async (request, reply) => {
        const overseer = request.user;
        const body = request.body;
        if (!body.userId) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing userId' });
            return;
        }
        if (body.userId === overseer.id) {
            reply.status(400).send({ error: 'Bad Request', message: 'You cannot delete yourself' });
            return;
        }
        const userRes = await (0, db_1.query)('SELECT full_name, role FROM users WHERE id = $1', [body.userId]);
        if (userRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'User not found' });
            return;
        }
        const targetUser = userRes.rows[0];
        // Perform cascade delete in db (farmers, farms, production cascade references automatically in schema.sql)
        await (0, db_1.query)('DELETE FROM users WHERE id = $1', [body.userId]);
        await (0, audit_1.logAudit)({
            performedBy: overseer.id,
            actionType: 'OVERSEER_USER_DELETE_OVERRIDE',
            entityAffected: 'users',
            previousValue: { id: body.userId, full_name: targetUser.full_name, role: targetUser.role },
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: overseer.id,
            actionDetails: `OVERSEER OVERRIDE: Deleted user account "${targetUser.full_name}" (Role: ${targetUser.role}) permanently from the national registry.`,
        });
        reply.send({ message: `User "${targetUser.full_name}" has been permanently deleted from the platform` });
    });
}
