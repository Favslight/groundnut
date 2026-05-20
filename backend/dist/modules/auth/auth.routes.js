"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../../db");
const auth_1 = require("../../validators/auth");
const audit_1 = require("../../utils/audit");
const rbac_1 = require("../../middleware/rbac");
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
async function authRoutes(fastify) {
    // 1. REGISTER Endpoint — FARMER only. Admins/Overseers are seeded via init.ts
    fastify.post('/register', async (request, reply) => {
        // Validate request body
        const body = auth_1.registerSchema.parse(request.body);
        // Hard-lock: only FARMER role can register via this public endpoint
        if (body.role && body.role !== 'FARMER') {
            reply.status(403).send({
                error: 'Forbidden',
                message: 'Administrative accounts cannot self-register. Contact the Overseer.',
            });
            return;
        }
        const client = await (0, db_1.getTransactionClient)();
        try {
            await client.begin();
            // Check if email already exists
            const existingUser = await client.query('SELECT id, email, phone_number, role, full_name, password_hash FROM users WHERE email = $1', [body.email]);
            if (existingUser.rows.length > 0) {
                const user = existingUser.rows[0];
                if (user.role !== 'FARMER') {
                    await client.rollback();
                    reply.status(403).send({
                        error: 'Forbidden',
                        message: 'This email belongs to an administrative account and cannot use farmer self-registration.',
                    });
                    return;
                }
                const validPassword = await bcryptjs_1.default.compare(body.password, user.password_hash);
                if (!validPassword) {
                    await client.rollback();
                    reply.status(401).send({
                        error: 'Unauthorized',
                        message: 'This email is already registered. Enter the original password to continue your registration.',
                    });
                    return;
                }
                const farmerRes = await client.query('SELECT id, status, farmer_id FROM farmers WHERE user_id = $1 LIMIT 1', [user.id]);
                if (farmerRes.rows.length === 0) {
                    const createFarmer = await client.query(`INSERT INTO farmers (user_id, status)
             VALUES ($1, 'PENDING_PAYMENT')
             RETURNING id, status, farmer_id`, [user.id]);
                    await client.commit();
                    const token = fastify.jwt.sign({
                        id: user.id,
                        email: user.email,
                        phone_number: user.phone_number,
                        role: user.role,
                        full_name: user.full_name,
                    });
                    reply.send({
                        resumed: true,
                        token,
                        user: {
                            id: user.id,
                            email: user.email,
                            phone_number: user.phone_number,
                            role: user.role,
                            full_name: user.full_name,
                            farmer: createFarmer.rows[0],
                        },
                    });
                    return;
                }
                const farmer = farmerRes.rows[0];
                if (farmer.status === 'PAYMENT_PENDING_APPROVAL') {
                    await client.rollback();
                    reply.status(409).send({
                        error: 'AwaitingApproval',
                        message: 'Your payment has already been submitted and is awaiting admin approval.',
                        farmer_status: farmer.status,
                    });
                    return;
                }
                if (farmer.status === 'ACTIVE') {
                    await client.rollback();
                    reply.status(409).send({
                        error: 'AlreadyActive',
                        message: 'This account is already active. Please login from the sign-in page.',
                        farmer_status: farmer.status,
                    });
                    return;
                }
                await client.commit();
                const token = fastify.jwt.sign({
                    id: user.id,
                    email: user.email,
                    phone_number: user.phone_number,
                    role: user.role,
                    full_name: user.full_name,
                });
                reply.send({
                    resumed: true,
                    token,
                    user: {
                        id: user.id,
                        email: user.email,
                        phone_number: user.phone_number,
                        role: user.role,
                        full_name: user.full_name,
                        farmer,
                    },
                });
                return;
            }
            // Hash password for new registration only
            const passwordHash = await bcryptjs_1.default.hash(body.password, 10);
            // Check registration settings
            const settingsRes = await client.query('SELECT paid_registration FROM platform_settings LIMIT 1');
            const isPaid = settingsRes.rows.length > 0 ? settingsRes.rows[0].paid_registration : true;
            // Insert core User — always FARMER role
            const userInsert = await client.query(`INSERT INTO users (email, phone_number, password_hash, role, full_name)
         VALUES ($1, $2, $3, 'FARMER', $4) RETURNING id, email, phone_number, role, full_name`, [body.email, body.phone_number, passwordHash, body.full_name]);
            const newUser = userInsert.rows[0];
            // Establish the farmer profile row immediately
            const initialStatus = isPaid ? 'PENDING_PAYMENT' : 'ACTIVE';
            const farmerInsert = await client.query(`INSERT INTO farmers (user_id, status)
         VALUES ($1, $2) RETURNING id, status, farmer_id`, [newUser.id, initialStatus]);
            const farmerRecord = farmerInsert.rows[0];
            await client.commit();
            // Sign a registration JWT — used to complete subsequent wizard steps
            const tokenPayload = {
                id: newUser.id,
                email: newUser.email,
                phone_number: newUser.phone_number,
                role: newUser.role,
                full_name: newUser.full_name,
            };
            const token = fastify.jwt.sign(tokenPayload);
            // Audit log registration
            await (0, audit_1.logAudit)({
                performedBy: newUser.id,
                actionType: 'USER_REGISTER',
                entityAffected: 'users',
                newValue: { id: newUser.id, role: newUser.role, email: newUser.email },
                ipAddress: request.ip,
            });
            reply.status(201).send({
                resumed: false,
                token,
                user: {
                    ...newUser,
                    farmer: farmerRecord,
                },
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
    // 2. LOGIN Endpoint
    fastify.post('/login', async (request, reply) => {
        const body = auth_1.loginSchema.parse(request.body);
        const userRes = await (0, db_1.query)('SELECT * FROM users WHERE email = $1', [body.email]);
        if (userRes.rows.length === 0) {
            reply.status(401).send({ error: 'Unauthorized', message: 'Invalid email or password' });
            return;
        }
        const user = userRes.rows[0];
        if (!user.is_active) {
            reply.status(403).send({ error: 'Forbidden', message: 'Account has been deactivated. Contact support.' });
            return;
        }
        const isValidPassword = await bcryptjs_1.default.compare(body.password, user.password_hash);
        if (!isValidPassword) {
            reply.status(401).send({ error: 'Unauthorized', message: 'Invalid email or password' });
            return;
        }
        // ----------------------------------------------------------------
        // FARMER LOGIN GUARD: Only ACTIVE farmers may access the portal.
        // ----------------------------------------------------------------
        if (user.role === 'FARMER') {
            const farmerRes = await (0, db_1.query)(`SELECT
          f.status,
          f.state_id,
          f.lga_id,
          f.identity_type,
          f.identity_url,
          f.profile_photo_url,
          COALESCE(farm_stats.farms_count, 0)::int as farms_count
        FROM farmers f
        LEFT JOIN (
          SELECT farmer_id, COUNT(*)::int as farms_count
          FROM farmer_farms
          GROUP BY farmer_id
        ) farm_stats ON farm_stats.farmer_id = f.id
        WHERE f.user_id = $1`, [user.id]);
            if (farmerRes.rows.length > 0) {
                const farmer = farmerRes.rows[0];
                const farmerStatus = farmer.status;
                if (farmerStatus === 'PENDING_PAYMENT') {
                    reply.status(403).send({
                        error: 'RegistrationPending',
                        message: 'Your registration is incomplete. Please complete your payment to finish registration.',
                        farmer_status: farmerStatus,
                    });
                    return;
                }
                if (farmerStatus === 'PAYMENT_PENDING_APPROVAL') {
                    reply.status(403).send({
                        error: 'AwaitingApproval',
                        message: 'Your payment has been received and is awaiting admin approval. You will be notified via SMS and email once your account is activated.',
                        farmer_status: farmerStatus,
                    });
                    return;
                }
                if (farmerStatus === 'REJECTED') {
                    reply.status(403).send({
                        error: 'RegistrationRejected',
                        message: 'Your registration payment was rejected. Please contact support or re-submit your payment proof.',
                        farmer_status: farmerStatus,
                    });
                    return;
                }
                if (farmerStatus === 'ACTIVE') {
                    const missingDetails = getMissingRegistrationDetails(farmer);
                    if (missingDetails.length > 0) {
                        reply.status(403).send({
                            error: 'RegistrationIncomplete',
                            message: `Your account is not yet eligible for login. Please complete all required registration details: ${missingDetails.join(', ')}.`,
                            farmer_status: farmerStatus,
                            missing_details: missingDetails,
                        });
                        return;
                    }
                }
            }
        }
        // Fetch full farmer profile if role is FARMER
        let farmerRecord = null;
        if (user.role === 'FARMER') {
            const farmerRes = await (0, db_1.query)(`SELECT f.*, s.name as state_name, s.code as state_code, l.name as lga_name 
         FROM farmers f 
         LEFT JOIN states s ON f.state_id = s.id 
         LEFT JOIN lgas l ON f.lga_id = l.id
         WHERE f.user_id = $1`, [user.id]);
            if (farmerRes.rows.length > 0) {
                farmerRecord = farmerRes.rows[0];
            }
        }
        // Sign Token
        const token = fastify.jwt.sign({
            id: user.id,
            email: user.email,
            phone_number: user.phone_number,
            role: user.role,
            full_name: user.full_name,
        });
        // Log Login action
        await (0, audit_1.logAudit)({
            performedBy: user.id,
            actionType: 'USER_LOGIN',
            entityAffected: 'users',
            ipAddress: request.ip,
        });
        reply.send({
            token,
            user: {
                id: user.id,
                email: user.email,
                phone_number: user.phone_number,
                role: user.role,
                full_name: user.full_name,
                farmer: farmerRecord,
            },
        });
    });
    // 3. GET SESSION PROFILE Endpoint
    fastify.get('/me', { preHandler: [rbac_1.authenticate] }, async (request, reply) => {
        const userRes = await (0, db_1.query)('SELECT id, email, phone_number, role, full_name, is_active, created_at FROM users WHERE id = $1', [request.user.id]);
        if (userRes.rows.length === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'User not found' });
            return;
        }
        const user = userRes.rows[0];
        let farmerRecord = null;
        if (user.role === 'FARMER') {
            const farmerRes = await (0, db_1.query)(`SELECT f.*, s.name as state_name, s.code as state_code, l.name as lga_name 
         FROM farmers f 
         LEFT JOIN states s ON f.state_id = s.id 
         LEFT JOIN lgas l ON f.lga_id = l.id
         WHERE f.user_id = $1`, [user.id]);
            if (farmerRes.rows.length > 0) {
                farmerRecord = farmerRes.rows[0];
            }
        }
        reply.send({
            ...user,
            farmer: farmerRecord,
        });
    });
}
