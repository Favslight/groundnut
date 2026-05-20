"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
exports.requireMinRole = requireMinRole;
exports.requireExactRole = requireExactRole;
const db_1 = require("../db");
const ROLE_SCORES = {
    OVERSEER: 4,
    SUPER_ADMIN: 3,
    ADMIN: 2,
    FARMER: 1,
};
// Hook to verify JWT token and inject user payload into request
async function authenticate(request, reply) {
    try {
        await request.jwtVerify();
        // Safety check: Validate if the user is active in the database
        const userRes = await (0, db_1.query)('SELECT is_active, role FROM users WHERE id = $1', [request.user.id]);
        if (userRes.rowCount === 0 || !userRes.rows[0].is_active) {
            reply.status(401).send({ error: 'Unauthorized', message: 'User account has been disabled or removed' });
            return;
        }
        // In case the role has changed since JWT generation, override request user role with real-time DB role
        request.user.role = userRes.rows[0].role;
    }
    catch (err) {
        reply.status(401).send({ error: 'Unauthorized', message: 'Invalid or expired authentication token' });
    }
}
// Higher-order function to restrict route access by role hierarchy
function requireMinRole(minRole) {
    return async (request, reply) => {
        const user = request.user;
        if (!user) {
            reply.status(401).send({ error: 'Unauthorized', message: 'Authentication required' });
            return;
        }
        const userScore = ROLE_SCORES[user.role] || 0;
        const requiredScore = ROLE_SCORES[minRole] || 0;
        if (userScore < requiredScore) {
            reply.status(403).send({
                error: 'Forbidden',
                message: `Insufficient permissions. Required role level: ${minRole}`,
            });
        }
    };
}
// Specific role check (exact matching)
function requireExactRole(allowedRoles) {
    return async (request, reply) => {
        const user = request.user;
        if (!user) {
            reply.status(401).send({ error: 'Unauthorized', message: 'Authentication required' });
            return;
        }
        if (!allowedRoles.includes(user.role)) {
            reply.status(403).send({
                error: 'Forbidden',
                message: 'You do not have permission to access this resource',
            });
        }
    };
}
