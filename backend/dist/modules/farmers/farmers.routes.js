"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.farmerRoutes = farmerRoutes;
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const auth_1 = require("../../validators/auth");
const idGenerator_1 = require("../../utils/idGenerator");
const audit_1 = require("../../utils/audit");
const cloudinary_1 = require("../../services/cloudinary");
async function farmerRoutes(fastify) {
    // ==========================================
    // FILE: Upload farmer passport photo
    // ==========================================
    fastify.post('/upload-passport', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const file = await request.file();
        if (!file) {
            reply.status(400).send({ error: 'Bad Request', message: 'No file uploaded. Attach a passport photo file.' });
            return;
        }
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!(0, cloudinary_1.validateFileType)(file.mimetype, allowedTypes)) {
            reply.status(400).send({
                error: 'Bad Request',
                message: 'Unsupported file type. Allowed formats: JPG, PNG, WEBP.',
            });
            return;
        }
        const originalExt = path_1.default.extname(file.filename || '').toLowerCase();
        const safeExt = originalExt || '.jpg';
        const tempPath = path_1.default.join(os_1.default.tmpdir(), `passport-${request.user.id}-${Date.now()}${safeExt}`);
        try {
            const buffer = await file.toBuffer();
            await fs_1.default.promises.writeFile(tempPath, buffer);
            const uploaded = await (0, cloudinary_1.uploadFile)(tempPath, 'groundnut_intel/passports');
            reply.send({
                url: uploaded.url,
                public_id: uploaded.publicId,
            });
        }
        finally {
            await fs_1.default.promises.unlink(tempPath).catch(() => { });
        }
    });
    // ==========================================
    // METADATA: States & LGAs (Public API)
    // ==========================================
    // Get all states
    fastify.get('/states', async (request, reply) => {
        const res = await (0, db_1.query)('SELECT id, name, code FROM states ORDER BY name ASC');
        reply.send(res.rows);
    });
    // Get LGAs for a state
    fastify.get('/states/:stateId/lgas', async (request, reply) => {
        const { stateId } = request.params;
        const res = await (0, db_1.query)('SELECT id, name FROM lgas WHERE state_id = $1 ORDER BY name ASC', [stateId]);
        reply.send(res.rows);
    });
    // ==========================================
    // PROFILE: Update profile (Farmer only)
    // ==========================================
    fastify.put('/profile', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        // Validate request body
        const body = auth_1.updateFarmerProfileSchema.parse(request.body);
        const client = await (0, db_1.getTransactionClient)();
        try {
            await client.begin();
            // Check if farmer record exists
            const farmerRes = await client.query('SELECT * FROM farmers WHERE user_id = $1', [user.id]);
            if (farmerRes.rowCount === 0) {
                await client.rollback();
                reply.status(404).send({ error: 'Not Found', message: 'Farmer profile record not found' });
                return;
            }
            const oldFarmer = farmerRes.rows[0];
            // Update farmer details
            const identityValue = body.identity_number?.trim() || body.identity_url?.trim() || oldFarmer.identity_url;
            const updateRes = await client.query(`UPDATE farmers 
         SET state_id = $1, lga_id = $2, profile_photo_url = $3, identity_type = $4, identity_url = $5, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $6
         RETURNING *`, [
                body.state_id,
                body.lga_id,
                body.profile_photo_url || oldFarmer.profile_photo_url,
                body.identity_type || oldFarmer.identity_type,
                identityValue,
                user.id,
            ]);
            let updatedFarmer = updateRes.rows[0];
            // Generate Farmer ID if farmer is already ACTIVE (e.g. via free_registration), but doesn't have an ID yet
            if (updatedFarmer.status === 'ACTIVE' && !updatedFarmer.farmer_id && body.state_id) {
                const uniqueId = await (0, idGenerator_1.generateFarmerId)(updatedFarmer.id, body.state_id, client.query.bind(client));
                const idUpdateRes = await client.query('UPDATE farmers SET farmer_id = $1 WHERE id = $2 RETURNING *', [uniqueId, updatedFarmer.id]);
                updatedFarmer = idUpdateRes.rows[0];
            }
            await client.commit();
            // Log the profile update
            await (0, audit_1.logAudit)({
                performedBy: user.id,
                actionType: 'FARMER_PROFILE_UPDATE',
                entityAffected: 'farmers',
                previousValue: { state_id: oldFarmer.state_id, lga_id: oldFarmer.lga_id },
                newValue: { state_id: updatedFarmer.state_id, lga_id: updatedFarmer.lga_id, farmer_id: updatedFarmer.farmer_id },
                ipAddress: request.ip,
            });
            // Fetch state and LGA text names for the response
            const nameRes = await (0, db_1.query)(`SELECT s.name as state_name, s.code as state_code, l.name as lga_name 
         FROM farmers f 
         LEFT JOIN states s ON f.state_id = s.id 
         LEFT JOIN lgas l ON f.lga_id = l.id
         WHERE f.id = $1`, [updatedFarmer.id]);
            reply.send({
                ...updatedFarmer,
                state_name: nameRes.rows[0]?.state_name || null,
                state_code: nameRes.rows[0]?.state_code || null,
                lga_name: nameRes.rows[0]?.lga_name || null,
            });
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
    // FARMS: Manage farms (Farmer only)
    // ==========================================
    // Add a new farm record
    fastify.post('/farms', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const body = request.body;
        // Verify farmer profile
        const farmerRes = await (0, db_1.query)('SELECT id FROM farmers WHERE user_id = $1', [user.id]);
        if (farmerRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Farmer profile not found' });
            return;
        }
        const farmerId = farmerRes.rows[0].id;
        const res = await (0, db_1.query)(`INSERT INTO farmer_farms (farmer_id, farm_name, size_hectares, latitude, longitude, crop_variety)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [
            farmerId,
            body.farm_name,
            body.size_hectares,
            body.latitude || null,
            body.longitude || null,
            body.crop_variety,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: user.id,
            actionType: 'FARM_CREATE',
            entityAffected: 'farmer_farms',
            newValue: res.rows[0],
            ipAddress: request.ip,
        });
        reply.status(201).send(res.rows[0]);
    });
    // Update an existing farm record belonging to current farmer
    fastify.put('/farms/:farmId', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const { farmId } = request.params;
        const body = request.body;
        const farmerRes = await (0, db_1.query)('SELECT id FROM farmers WHERE user_id = $1', [user.id]);
        if (farmerRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Farmer profile not found' });
            return;
        }
        const farmerId = farmerRes.rows[0].id;
        const existingFarmRes = await (0, db_1.query)('SELECT * FROM farmer_farms WHERE id = $1 AND farmer_id = $2', [farmId, farmerId]);
        if (existingFarmRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Farm record not found for this farmer' });
            return;
        }
        const oldFarm = existingFarmRes.rows[0];
        const updateRes = await (0, db_1.query)(`UPDATE farmer_farms
       SET farm_name = $1, size_hectares = $2, latitude = $3, longitude = $4, crop_variety = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND farmer_id = $7
       RETURNING *`, [
            body.farm_name,
            body.size_hectares,
            body.latitude || null,
            body.longitude || null,
            body.crop_variety,
            farmId,
            farmerId,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: user.id,
            actionType: 'FARM_UPDATE',
            entityAffected: 'farmer_farms',
            previousValue: oldFarm,
            newValue: updateRes.rows[0],
            ipAddress: request.ip,
        });
        reply.send(updateRes.rows[0]);
    });
    // Get all farms of current farmer
    fastify.get('/farms', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const farmerRes = await (0, db_1.query)('SELECT id FROM farmers WHERE user_id = $1', [user.id]);
        if (farmerRes.rowCount === 0) {
            reply.send([]);
            return;
        }
        const res = await (0, db_1.query)('SELECT * FROM farmer_farms WHERE farmer_id = $1 ORDER BY created_at DESC', [farmerRes.rows[0].id]);
        reply.send(res.rows);
    });
    // ==========================================
    // PRODUCTION: Yield history (Farmer only)
    // ==========================================
    // Add or update production record
    fastify.post('/production', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const body = request.body;
        const farmerRes = await (0, db_1.query)('SELECT id FROM farmers WHERE user_id = $1', [user.id]);
        if (farmerRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Farmer profile not found' });
            return;
        }
        const farmerId = farmerRes.rows[0].id;
        const res = await (0, db_1.query)(`INSERT INTO farmer_production_history (farmer_id, year, bags_harvested, yield_kg)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (farmer_id, year)
       DO UPDATE SET bags_harvested = EXCLUDED.bags_harvested, yield_kg = EXCLUDED.yield_kg, updated_at = CURRENT_TIMESTAMP
       RETURNING *`, [farmerId, body.year, body.bags_harvested, body.yield_kg]);
        await (0, audit_1.logAudit)({
            performedBy: user.id,
            actionType: 'PRODUCTION_HISTORY_UPSERT',
            entityAffected: 'farmer_production_history',
            newValue: res.rows[0],
            ipAddress: request.ip,
        });
        reply.send(res.rows[0]);
    });
    // Get production yield records
    fastify.get('/production', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const user = request.user;
        const farmerRes = await (0, db_1.query)('SELECT id FROM farmers WHERE user_id = $1', [user.id]);
        if (farmerRes.rowCount === 0) {
            reply.send([]);
            return;
        }
        const res = await (0, db_1.query)('SELECT * FROM farmer_production_history WHERE farmer_id = $1 ORDER BY year DESC', [farmerRes.rows[0].id]);
        reply.send(res.rows);
    });
    // ==========================================
    // ADMIN: List all farmers in the registry
    // ==========================================
    fastify.get('/', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const sql = `
      SELECT 
        f.*,
        u.full_name,
        u.phone_number,
        u.email,
        u.is_active,
        s.name as state_name,
        s.code as state_code,
        l.name as lga_name,
        COALESCE(farm_stats.farms_count, 0) as farms_count,
        COALESCE(farm_stats.total_hectares, 0.0) as total_hectares
      FROM farmers f
      JOIN users u ON f.user_id = u.id
      LEFT JOIN states s ON f.state_id = s.id
      LEFT JOIN lgas l ON f.lga_id = l.id
      LEFT JOIN (
        SELECT farmer_id, COUNT(*)::int as farms_count, SUM(size_hectares)::numeric as total_hectares
        FROM farmer_farms
        GROUP BY farmer_id
      ) farm_stats ON f.id = farm_stats.farmer_id
      ORDER BY f.created_at DESC
    `;
        const res = await (0, db_1.query)(sql);
        reply.send(res.rows);
    });
}
