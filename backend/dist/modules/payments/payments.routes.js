"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentRoutes = paymentRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const idGenerator_1 = require("../../utils/idGenerator");
const audit_1 = require("../../utils/audit");
const sms_1 = require("../../services/sms");
function getMissingRegistrationDetails(farmer) {
    const missing = [];
    if (!farmer.state_id)
        missing.push('state');
    if (!farmer.lga_id)
        missing.push('LGA');
    if (!farmer.identity_type)
        missing.push('identity type');
    if (!farmer.identity_url)
        missing.push('identity number');
    if (!farmer.profile_photo_url)
        missing.push('passport photo');
    if (!farmer.farms_count || farmer.farms_count < 1)
        missing.push('at least one farm record');
    return missing;
}
async function paymentRoutes(fastify) {
    // ==========================================
    // FARMER: Upload manual payment
    // ==========================================
    fastify.post('/upload', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const body = request.body;
        if (!body.payment_reference || !body.uploaded_receipt || !body.amount) {
            reply.status(400).send({ error: 'Bad Request', message: 'Missing payment_reference, uploaded_receipt, or amount' });
            return;
        }
        const client = await (0, db_1.getTransactionClient)();
        try {
            await client.begin();
            // Lock the farmer row first (FOR UPDATE cannot be used with grouped joins)
            const farmerBaseRes = await client.query(`SELECT 
          id, 
          status,
          state_id,
          lga_id,
          identity_type,
          identity_url,
          profile_photo_url
        FROM farmers
        WHERE user_id = $1
        FOR UPDATE`, [user.id]);
            const farmerCountRes = farmerBaseRes.rows.length > 0
                ? await client.query(`SELECT COUNT(*)::int as farms_count
             FROM farmer_farms
             WHERE farmer_id = $1`, [farmerBaseRes.rows[0].id])
                : { rows: [{ farms_count: 0 }] };
            const farmerRes = {
                rows: farmerBaseRes.rows.length > 0
                    ? [{
                            ...farmerBaseRes.rows[0],
                            farms_count: farmerCountRes.rows[0]?.farms_count ?? 0,
                        }]
                    : [],
            };
            if (farmerRes.rows.length === 0) {
                await client.rollback();
                reply.status(404).send({ error: 'Not Found', message: 'Farmer profile record not found' });
                return;
            }
            const farmer = farmerRes.rows[0];
            const missingDetails = getMissingRegistrationDetails(farmer);
            if (farmer.status === 'ACTIVE') {
                await client.rollback();
                reply.status(400).send({ error: 'Bad Request', message: 'Your account is already active. Payment proof is no longer required.' });
                return;
            }
            if (farmer.status === 'PAYMENT_PENDING_APPROVAL') {
                await client.rollback();
                reply.status(400).send({
                    error: 'Bad Request',
                    message: 'Your payment proof is already awaiting admin review. Please wait for approval notification.',
                });
                return;
            }
            if (missingDetails.length > 0) {
                await client.rollback();
                reply.status(400).send({
                    error: 'RegistrationIncomplete',
                    message: `Complete all required registration details before submitting payment proof: ${missingDetails.join(', ')}.`,
                    missing_details: missingDetails,
                });
                return;
            }
            // Check if reference already exists
            const refCheck = await client.query('SELECT id FROM payments WHERE payment_reference = $1', [body.payment_reference]);
            if (refCheck.rows.length > 0) {
                await client.rollback();
                reply.status(400).send({ error: 'Bad Request', message: 'Payment reference has already been submitted' });
                return;
            }
            // Create payment record
            const paymentInsert = await client.query(`INSERT INTO payments (farmer_id, payment_reference, uploaded_receipt, amount, status)
         VALUES ($1, $2, $3, $4, 'PENDING') RETURNING *`, [farmer.id, body.payment_reference, body.uploaded_receipt, body.amount]);
            // Update farmer status to PAYMENT_PENDING_APPROVAL
            await client.query("UPDATE farmers SET status = 'PAYMENT_PENDING_APPROVAL', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [farmer.id]);
            await client.commit();
            await (0, audit_1.logAudit)({
                performedBy: user.id,
                actionType: 'PAYMENT_UPLOAD',
                entityAffected: 'payments',
                newValue: paymentInsert.rows[0],
                ipAddress: request.ip,
            });
            reply.status(201).send(paymentInsert.rows[0]);
        }
        catch (error) {
            await client.rollback();
            throw error;
        }
        finally {
            client.release();
        }
    });
    // ==========================================
    // ADMIN: Retrieve pending payments
    // ==========================================
    fastify.get('/pending', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const sql = `
      SELECT 
        p.*,
        u.full_name as farmer_name,
        u.phone_number as farmer_phone,
        f.farmer_id,
        s.name as state_name,
        l.name as lga_name
      FROM payments p
      JOIN farmers f ON p.farmer_id = f.id
      JOIN users u ON f.user_id = u.id
      LEFT JOIN states s ON f.state_id = s.id
      LEFT JOIN lgas l ON f.lga_id = l.id
      WHERE p.status = 'PENDING'
      ORDER BY p.created_at ASC
    `;
        const res = await (0, db_1.query)(sql);
        reply.send(res.rows);
    });
    // ==========================================
    // ADMIN: Approve or Reject a payment
    // ==========================================
    fastify.post('/:paymentId/review', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const { paymentId } = request.params;
        const body = request.body;
        if (!body.action || !['APPROVE', 'REJECT'].includes(body.action)) {
            reply.status(400).send({ error: 'Bad Request', message: 'Action must be APPROVE or REJECT' });
            return;
        }
        const client = await (0, db_1.getTransactionClient)();
        try {
            await client.begin();
            // Lock payment record for update
            const payRes = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
            if (payRes.rows.length === 0) {
                await client.rollback();
                reply.status(404).send({ error: 'Not Found', message: 'Payment record not found' });
                return;
            }
            const payment = payRes.rows[0];
            if (payment.status !== 'PENDING') {
                await client.rollback();
                reply.status(400).send({ error: 'Bad Request', message: 'Payment is already reviewed' });
                return;
            }
            // Fetch farmer profile and associated user (needed for phone number)
            const farmerRes = await client.query(`SELECT 
          f.*, 
          u.phone_number, 
          u.full_name,
          COALESCE(farm_stats.farms_count, 0)::int as farms_count
         FROM farmers f 
         JOIN users u ON f.user_id = u.id 
         LEFT JOIN (
           SELECT farmer_id, COUNT(*)::int as farms_count
           FROM farmer_farms
           GROUP BY farmer_id
         ) farm_stats ON farm_stats.farmer_id = f.id
         WHERE f.id = $1`, [payment.farmer_id]);
            if (farmerRes.rows.length === 0) {
                await client.rollback();
                reply.status(404).send({ error: 'Not Found', message: 'Farmer profile record not found' });
                return;
            }
            const farmer = farmerRes.rows[0];
            if (body.action === 'APPROVE') {
                // Validate full registration completeness before approving
                const missingDetails = getMissingRegistrationDetails(farmer);
                if (missingDetails.length > 0) {
                    await client.rollback();
                    reply.status(400).send({
                        error: 'RegistrationIncomplete',
                        message: `Cannot approve payment: farmer registration is incomplete (${missingDetails.join(', ')}).`,
                        missing_details: missingDetails,
                    });
                    return;
                }
                // 1. Generate Custom Farmer Unique ID
                const customFarmerId = await (0, idGenerator_1.generateFarmerId)(farmer.id, farmer.state_id, client.query.bind(client));
                // 2. Update payment status
                await client.query(`UPDATE payments 
           SET status = 'APPROVED', approved_by = $1, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`, [admin.id, paymentId]);
                // 3. Update farmer profile to ACTIVE and assign the Farmer ID
                await client.query(`UPDATE farmers 
           SET status = 'ACTIVE', farmer_id = $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`, [customFarmerId, farmer.id]);
                await client.commit();
                // 4. Log actions
                await (0, audit_1.logAudit)({
                    performedBy: admin.id,
                    actionType: 'PAYMENT_APPROVE',
                    entityAffected: 'payments',
                    newValue: { payment_id: paymentId, farmer_id: farmer.id, generated_farmer_id: customFarmerId },
                    ipAddress: request.ip,
                });
                await (0, audit_1.logAdminAction)({
                    adminId: admin.id,
                    actionDetails: `Approved payment ref ${payment.payment_reference}. Farmer ID generated: ${customFarmerId}`,
                    targetUserId: farmer.user_id,
                });
                // 5. Send successful registration SMS
                const smsMessage = `The National Groundnut Registry has been upgraded. Welcome ${farmer.full_name}! Your payment is approved. Your UNIQUE groundnut farmer ID is: ${customFarmerId}. You now have full access to grants and agricultural inputs.`;
                await (0, sms_1.sendSms)({
                    phoneNumber: farmer.phone_number,
                    message: smsMessage,
                    sentBy: admin.id,
                });
                reply.send({ message: 'Payment approved successfully', farmer_id: customFarmerId });
            }
            else {
                // Rejecting payment
                const reason = body.rejection_reason || 'Incomplete payment validation';
                // 1. Update payment status
                await client.query(`UPDATE payments 
           SET status = 'REJECTED', rejection_reason = $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`, [reason, paymentId]);
                // 2. Reset farmer status back to PENDING_PAYMENT
                await client.query(`UPDATE farmers 
           SET status = 'PENDING_PAYMENT', updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`, [farmer.id]);
                await client.commit();
                // 3. Log actions
                await (0, audit_1.logAudit)({
                    performedBy: admin.id,
                    actionType: 'PAYMENT_REJECT',
                    entityAffected: 'payments',
                    newValue: { payment_id: paymentId, reason },
                    ipAddress: request.ip,
                });
                await (0, audit_1.logAdminAction)({
                    adminId: admin.id,
                    actionDetails: `Rejected payment ref ${payment.payment_reference}. Reason: ${reason}`,
                    targetUserId: farmer.user_id,
                });
                // 4. Send rejection SMS
                const smsMessage = `Attention: Your payment transfer for the Groundnut Registry was rejected. Reason: ${reason}. Please visit the portal to re-upload proof of payment.`;
                await (0, sms_1.sendSms)({
                    phoneNumber: farmer.phone_number,
                    message: smsMessage,
                    sentBy: admin.id,
                });
                reply.send({ message: 'Payment rejected successfully', reason });
            }
        }
        catch (error) {
            await client.rollback();
            throw error;
        }
        finally {
            client.release();
        }
    });
    // ==========================================
    // ADMIN: Retrieve payment history
    // ==========================================
    fastify.get('/history', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const res = await (0, db_1.query)(`SELECT p.*, u.full_name as farmer_name, u.phone_number as farmer_phone
       FROM payments p
       JOIN farmers f ON p.farmer_id = f.id
       JOIN users u ON f.user_id = u.id
       ORDER BY p.updated_at DESC`);
        reply.send(res.rows);
    });
}
