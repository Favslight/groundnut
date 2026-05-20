import { z } from 'zod';

export const registerSchema = z.object({
  phone_number: z.string().min(10, 'Phone number must be at least 10 digits').max(15),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  full_name: z.string().min(3, 'Full name must be at least 3 characters'),
  role: z.enum(['OVERSEER', 'SUPER_ADMIN', 'ADMIN', 'FARMER']).default('FARMER'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6),
});

export const updateFarmerProfileSchema = z.object({
  state_id: z.number().int('State ID must be an integer'),
  lga_id: z.number().int('LGA ID must be an integer'),
  profile_photo_url: z.string().min(3, 'Profile photo is required').optional().nullable(),
  identity_type: z.string().min(2, 'Identity type is required').optional().nullable(),
  identity_number: z.string().min(6, 'Identity number is required').optional().nullable(),
  // Legacy compatibility (older frontend payloads)
  identity_url: z.string().min(3, 'Invalid identity value').optional().nullable(),
});

export const createAdminSchema = z.object({
  phone_number: z.string().min(10).max(15),
  email: z.string().email().optional(),
  password: z.string().min(6),
  full_name: z.string().min(3),
  role: z.enum(['SUPER_ADMIN', 'ADMIN']),
});
