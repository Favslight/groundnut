"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAudit = logAudit;
exports.logAdminAction = logAdminAction;
const db_1 = require("../db");
async function logAudit(options) {
    const { performedBy, actionType, entityAffected, previousValue = null, newValue = null, ipAddress = '0.0.0.0', } = options;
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
        await (0, db_1.query)(sql, [
            performedBy,
            actionType,
            entityAffected,
            previousValue ? JSON.stringify(previousValue) : null,
            newValue ? JSON.stringify(newValue) : null,
            ipAddress,
        ]);
    }
    catch (error) {
        console.error('Failed to write audit log entry:', error);
    }
}
async function logAdminAction(options) {
    const { adminId, actionDetails, targetUserId = null } = options;
    const sql = `
    INSERT INTO admin_actions (
      admin_id,
      action_details,
      target_user_id
    ) VALUES ($1, $2, $3)
  `;
    try {
        await (0, db_1.query)(sql, [adminId, actionDetails, targetUserId]);
    }
    catch (error) {
        console.error('Failed to log admin action:', error);
    }
}
