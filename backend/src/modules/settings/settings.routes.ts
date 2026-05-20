import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '../../db';
import { authenticate, requireMinRole } from '../../middleware/rbac';
import { logAudit } from '../../utils/audit';

export async function settingsRoutes(fastify: FastifyInstance) {
  
  // ==========================================
  // PUBLIC: Retrieve Current Settings
  // ==========================================
  fastify.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const res = await query('SELECT * FROM platform_settings LIMIT 1');
    if (res.rows.length === 0) {
      reply.status(404).send({ error: 'Not Found', message: 'Platform settings not configured' });
      return;
    }
    reply.send(res.rows[0]);
  });

  // ==========================================
  // SUPER_ADMIN: Modify Settings
  // ==========================================
  fastify.put('/', { preHandler: [authenticate, requireMinRole('SUPER_ADMIN')] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const admin = request.user;
    const body = request.body as {
      paid_registration: boolean;
      registration_fee: number;
      bank_name: string;
      account_name: string;
      account_number: string;
    };

    // Validate body
    if (body.paid_registration === undefined || !body.registration_fee || !body.bank_name || !body.account_name || !body.account_number) {
      reply.status(400).send({ error: 'Bad Request', message: 'Missing settings configuration fields' });
      return;
    }

    // Get current setting for audit
    const currentRes = await query('SELECT * FROM platform_settings LIMIT 1');
    const oldSettings = currentRes.rows.length > 0 ? currentRes.rows[0] : null;

    let res;
    if (oldSettings) {
      // Update existing setting
      res = await query(
        `UPDATE platform_settings 
         SET paid_registration = $1, registration_fee = $2, bank_name = $3, account_name = $4, account_number = $5, updated_by = $6, updated_at = CURRENT_TIMESTAMP
         WHERE id = $7 RETURNING *`,
        [
          body.paid_registration,
          body.registration_fee,
          body.bank_name,
          body.account_name,
          body.account_number,
          admin.id,
          oldSettings.id,
        ]
      );
    } else {
      // Insert first setting if missing
      res = await query(
        `INSERT INTO platform_settings (paid_registration, registration_fee, bank_name, account_name, account_number, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          body.paid_registration,
          body.registration_fee,
          body.bank_name,
          body.account_name,
          body.account_number,
          admin.id,
        ]
      );
    }

    const newSettings = res.rows[0];

    // Log the change
    await logAudit({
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
