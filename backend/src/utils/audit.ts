import { query } from '../db';

interface AuditLogOptions {
  performedBy: string | null; // User UUID or null for anonymous actions (like signup)
  actionType: string;         // e.g. 'USER_LOGIN', 'PAYMENT_APPROVE', 'SETTINGS_UPDATE'
  entityAffected: string;     // e.g. 'users', 'payments', 'platform_settings'
  previousValue?: any;        // JSON object of before state
  newValue?: any;             // JSON object of after state
  ipAddress?: string;         // IPv4 or IPv6 string
}

export async function logAudit(options: AuditLogOptions): Promise<void> {
  const {
    performedBy,
    actionType,
    entityAffected,
    previousValue = null,
    newValue = null,
    ipAddress = '0.0.0.0',
  } = options;

  const sql = `
    INSERT INTO audit_logs (
      performed_by,
      action_type,
      entity_affected,
      previous_value,
      new_value,
      ip_address
    ) VALUES ($1, $2, $3, $4, $5, $6)
  `;

  try {
    await query(sql, [
      performedBy,
      actionType,
      entityAffected,
      previousValue ? JSON.stringify(previousValue) : null,
      newValue ? JSON.stringify(newValue) : null,
      ipAddress,
    ]);
  } catch (error) {
    console.error('Failed to write audit log entry:', error);
  }
}

interface AdminActionOptions {
  adminId: string;
  actionDetails: string;
  targetUserId?: string | null;
}

export async function logAdminAction(options: AdminActionOptions): Promise<void> {
  const { adminId, actionDetails, targetUserId = null } = options;

  const sql = `
    INSERT INTO admin_actions (
      admin_id,
      action_details,
      target_user_id
    ) VALUES ($1, $2, $3)
  `;

  try {
    await query(sql, [adminId, actionDetails, targetUserId]);
  } catch (error) {
    console.error('Failed to log admin action:', error);
  }
}
