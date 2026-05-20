"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAdminSchema = exports.updateFarmerProfileSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
exports.registerSchema = zod_1.z.object({
    phone_number: zod_1.z.string().min(10, 'Phone number must be at least 10 digits').max(15),
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(6, 'Password must be at least 6 characters'),
    full_name: zod_1.z.string().min(3, 'Full name must be at least 3 characters'),
    role: zod_1.z.enum(['OVERSEER', 'SUPER_ADMIN', 'ADMIN', 'FARMER']).default('FARMER'),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(6),
});
exports.updateFarmerProfileSchema = zod_1.z.object({
    state_id: zod_1.z.number().int('State ID must be an integer'),
    lga_id: zod_1.z.number().int('LGA ID must be an integer'),
    profile_photo_url: zod_1.z.string().min(3, 'Profile photo is required').optional().nullable(),
    identity_type: zod_1.z.string().min(2, 'Identity type is required').optional().nullable(),
    identity_number: zod_1.z.string().min(6, 'Identity number is required').optional().nullable(),
    // Legacy compatibility (older frontend payloads)
    identity_url: zod_1.z.string().min(3, 'Invalid identity value').optional().nullable(),
});
exports.createAdminSchema = zod_1.z.object({
    phone_number: zod_1.z.string().min(10).max(15),
    email: zod_1.z.string().email().optional(),
    password: zod_1.z.string().min(6),
    full_name: zod_1.z.string().min(3),
    role: zod_1.z.enum(['SUPER_ADMIN', 'ADMIN']),
});
