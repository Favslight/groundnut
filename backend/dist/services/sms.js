"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSms = sendSms;
exports.sendBulkSmsCampaign = sendBulkSmsCampaign;
const db_1 = require("../db");
// 1. A simulated provider logging to CLI / DB
class MockSmsProvider {
    async sendSms(phoneNumber, message) {
        console.log(`[SMS SENDER] Dispatching to ${phoneNumber}: "${message}"`);
        // Simulate slight network latency and a high success rate
        await new Promise((resolve) => setTimeout(resolve, 100));
        const isSuccess = phoneNumber.length >= 10;
        return {
            success: isSuccess,
            providerResponse: isSuccess
                ? 'MockProvider: Message accepted, ID: mock_msg_' + Math.random().toString(36).substr(2, 9)
                : 'MockProvider: Invalid phone number format',
            deliveryStatus: isSuccess ? 'SENT' : 'FAILED',
        };
    }
}
// Instantiate active provider. Can be swapped for Twilio/Termii easily
const activeSmsProvider = new MockSmsProvider();
/**
 * Sends a single SMS and records the audit log in the db
 */
async function sendSms(options) {
    const { phoneNumber, message, sentBy } = options;
    let deliveryStatus = 'PENDING';
    let providerResponse = 'Pending transmission';
    // 1. Insert initial log
    const logRes = await (0, db_1.query)(`INSERT INTO sms_logs (phone_number, message, delivery_status, provider_response, sent_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`, [phoneNumber, message, deliveryStatus, providerResponse, sentBy]);
    const logId = logRes.rows[0].id;
    try {
        // 2. Dispatch using active provider
        const response = await activeSmsProvider.sendSms(phoneNumber, message);
        // 3. Update database log with result
        await (0, db_1.query)(`UPDATE sms_logs 
       SET delivery_status = $1, provider_response = $2, sent_at = CURRENT_TIMESTAMP
       WHERE id = $3`, [response.deliveryStatus, response.providerResponse, logId]);
        return response;
    }
    catch (error) {
        const errorMsg = error?.message || 'Unknown provider error';
        await (0, db_1.query)(`UPDATE sms_logs 
       SET delivery_status = 'FAILED', provider_response = $1, sent_at = CURRENT_TIMESTAMP
       WHERE id = $2`, [errorMsg, logId]);
        return {
            success: false,
            providerResponse: errorMsg,
            deliveryStatus: 'FAILED',
        };
    }
}
/**
 * Sends a bulk campaign and reports details
 */
async function sendBulkSmsCampaign(numbers, message, sentBy) {
    let sent = 0;
    let failed = 0;
    // Process sequentially to prevent pool saturation and comply with rate limits
    for (const num of numbers) {
        try {
            const res = await sendSms({ phoneNumber: num, message, sentBy });
            if (res.success) {
                sent++;
            }
            else {
                failed++;
            }
        }
        catch {
            failed++;
        }
    }
    return {
        total: numbers.length,
        sent,
        failed,
    };
}
