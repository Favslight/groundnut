"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.smsRoutes = smsRoutes;
const xlsx_1 = __importDefault(require("xlsx"));
const rbac_1 = require("../../middleware/rbac");
const sms_1 = require("../../services/sms");
const db_1 = require("../../db");
const audit_1 = require("../../utils/audit");
async function smsRoutes(fastify) {
    // ==========================================
    // ADMIN: Launch Campaign from Legacy Sheet
    // ==========================================
    fastify.post('/campaign', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        // Parse uploaded file
        const fileData = await request.file();
        if (!fileData) {
            reply.status(400).send({ error: 'Bad Request', message: 'No spreadsheet file uploaded. Please attach an Excel (.xlsx) or CSV file.' });
            return;
        }
        try {
            // 1. Read file buffer
            const buffer = await fileData.toBuffer();
            // 2. Parse spreadsheet using XLSX in-memory
            const workbook = xlsx_1.default.read(buffer, { type: 'buffer' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const rows = xlsx_1.default.utils.sheet_to_json(worksheet);
            // 3. Robust column detector to extract valid phone numbers
            const phoneNumbersSet = new Set();
            for (const row of rows) {
                for (const key of Object.keys(row)) {
                    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
                    const isPhoneColumn = normalizedKey.includes('phone') ||
                        normalizedKey.includes('mobile') ||
                        normalizedKey.includes('tel') ||
                        normalizedKey.includes('number') ||
                        normalizedKey.includes('contact');
                    if (isPhoneColumn) {
                        const val = String(row[key]).trim();
                        // Sanitize: strip non-digits (except optional leading +)
                        const digits = val.replace(/[^\d+]/g, '');
                        if (digits.length >= 10 && digits.length <= 15) {
                            phoneNumbersSet.add(digits);
                        }
                    }
                }
            }
            const extractedNumbers = Array.from(phoneNumbersSet);
            if (extractedNumbers.length === 0) {
                reply.status(400).send({
                    error: 'Bad Request',
                    message: 'No valid phone numbers found in the uploaded file. Check that the columns are labeled appropriately (e.g. Phone, Mobile, Contact Number).'
                });
                return;
            }
            // Default Campaign SMS Message
            const campaignMessage = `The National Groundnut Registry has been upgraded. Register now: https://groundnut.ng/register Benefits include grants, support, and agricultural opportunities.`;
            // 4. Dispatch simulated bulk SMS campaigns in the background
            // To prevent holding HTTP request, we return metadata and run dispatch in the background
            fastify.log.info(`Launching SMS Campaign. Extracting ${extractedNumbers.length} numbers. Sent by: ${admin.full_name}`);
            // Trigger bulk send asynchronously
            (0, sms_1.sendBulkSmsCampaign)(extractedNumbers, campaignMessage, admin.id)
                .then((report) => {
                fastify.log.info(`SMS Campaign completed. Total: ${report.total}, Sent: ${report.sent}, Failed: ${report.failed}`);
            })
                .catch((err) => {
                fastify.log.error('Error running bulk SMS campaign task', err);
            });
            // 5. Log audit trail of campaign execution
            await (0, audit_1.logAudit)({
                performedBy: admin.id,
                actionType: 'SMS_CAMPAIGN_LAUNCH',
                entityAffected: 'sms_logs',
                newValue: {
                    numbers_found: extractedNumbers.length,
                    filename: fileData.filename,
                    message_preview: campaignMessage,
                },
                ipAddress: request.ip,
            });
            await (0, audit_1.logAdminAction)({
                adminId: admin.id,
                actionDetails: `Launched onboarding SMS Campaign from file "${fileData.filename}". Dispatched invitations to ${extractedNumbers.length} unique phone numbers.`,
            });
            reply.send({
                message: 'Onboarding SMS Campaign successfully initiated in background.',
                numbers_extracted_count: extractedNumbers.length,
                numbers_preview: extractedNumbers.slice(0, 5),
                campaign_message: campaignMessage,
            });
        }
        catch (err) {
            fastify.log.error('Spreadsheet parsing failure:', err);
            reply.status(500).send({ error: 'Internal Server Error', message: 'Failed to process spreadsheet file: ' + err.message });
        }
    });
    // ==========================================
    // ADMIN: Retrieve SMS Logs
    // ==========================================
    fastify.get('/logs', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const res = await (0, db_1.query)(`SELECT s.*, u.full_name as sent_by_name
       FROM sms_logs s
       LEFT JOIN users u ON s.sent_by = u.id
       ORDER BY s.sent_at DESC
       LIMIT 100`);
        reply.send(res.rows);
    });
}
