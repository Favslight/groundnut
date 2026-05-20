"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportsRoutes = reportsRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const audit_1 = require("../../utils/audit");
const industrial_utils_1 = require("../industrial/industrial.utils");
function validateMonthYear(month, year) {
    if (!month || month < 1 || month > 12)
        return 'reporting_month must be between 1 and 12';
    if (!year || year < 2000 || year > 2100)
        return 'reporting_year must be between 2000 and 2100';
    return null;
}
function buildCalculatedReportFields(body) {
    const byproductOutputMt = body.byproduct_output_mt || 0;
    const profitability = (0, industrial_utils_1.calculateIndustrialProfitability)({
        rawGroundnutMt: body.raw_groundnut_mt,
        oilOutputMt: body.oil_output_mt,
        byproductOutputMt,
        avgSeedCostPerMt: body.avg_seed_cost_per_mt,
        operatingCost: body.operating_cost,
        sellingPricePerLiter: body.selling_price_per_liter,
    });
    return {
        byproduct_output_mt: (0, industrial_utils_1.round2)(byproductOutputMt),
        oil_output_liters: profitability.oilOutputLiters,
        oil_output_jerrycans: profitability.oilOutputJerrycans,
        estimated_revenue: profitability.estimatedRevenue,
        estimated_profit: profitability.estimatedProfit,
        estimated_profit_margin: profitability.estimatedProfitMargin,
    };
}
async function reportsRoutes(fastify) {
    // Admin list industrial reports
    fastify.get('/industrial/monthly/admin', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const queryString = request.query;
        const conditions = [];
        const values = [];
        let idx = 1;
        if (queryString.reporting_year) {
            conditions.push(`r.reporting_year = $${idx++}`);
            values.push(Number(queryString.reporting_year));
        }
        if (queryString.reporting_month) {
            conditions.push(`r.reporting_month = $${idx++}`);
            values.push(Number(queryString.reporting_month));
        }
        if (queryString.company_id) {
            conditions.push(`r.company_id = $${idx++}`);
            values.push(queryString.company_id);
        }
        if (queryString.data_source) {
            conditions.push(`r.data_source = $${idx++}`);
            values.push(queryString.data_source);
        }
        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const res = await (0, db_1.query)(`SELECT
         r.*,
         c.company_name,
         c.slug as company_slug,
         ss.name as source_state_name,
         sl.name as source_lga_name,
         u.full_name as created_by_name
       FROM industrial_monthly_reports r
       JOIN oil_processing_companies c ON c.id = r.company_id
       LEFT JOIN states ss ON ss.id = r.source_state_id
       LEFT JOIN lgas sl ON sl.id = r.source_lga_id
       LEFT JOIN users u ON u.id = r.created_by
       ${whereClause}
       ORDER BY r.reporting_year DESC, r.reporting_month DESC, r.created_at DESC`, values);
        reply.send(res.rows);
    });
    // Admin create monthly report
    fastify.post('/industrial/monthly', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const body = request.body;
        if (!body.company_id || !body.raw_groundnut_mt || !body.oil_output_mt || !body.avg_seed_cost_per_mt || !body.selling_price_per_liter) {
            reply.status(400).send({
                error: 'Bad Request',
                message: 'company_id, raw_groundnut_mt, oil_output_mt, avg_seed_cost_per_mt and selling_price_per_liter are required',
            });
            return;
        }
        const monthYearError = validateMonthYear(body.reporting_month, body.reporting_year);
        if (monthYearError) {
            reply.status(400).send({ error: 'Bad Request', message: monthYearError });
            return;
        }
        const calc = buildCalculatedReportFields(body);
        const insertRes = await (0, db_1.query)(`INSERT INTO industrial_monthly_reports (
        company_id,
        reporting_month,
        reporting_year,
        raw_groundnut_mt,
        source_state_id,
        source_lga_id,
        oil_output_mt,
        oil_output_liters,
        oil_output_jerrycans,
        byproduct_output_mt,
        avg_seed_cost_per_mt,
        operating_cost,
        selling_price_per_liter,
        estimated_revenue,
        estimated_profit,
        estimated_profit_margin,
        data_source,
        is_estimated,
        notes,
        created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
      )
      RETURNING *`, [
            body.company_id,
            body.reporting_month,
            body.reporting_year,
            body.raw_groundnut_mt,
            body.source_state_id || null,
            body.source_lga_id || null,
            body.oil_output_mt,
            calc.oil_output_liters,
            calc.oil_output_jerrycans,
            calc.byproduct_output_mt,
            body.avg_seed_cost_per_mt,
            body.operating_cost || 0,
            body.selling_price_per_liter,
            calc.estimated_revenue,
            calc.estimated_profit,
            calc.estimated_profit_margin,
            body.data_source || 'MANUAL_ADMIN',
            body.is_estimated !== undefined ? body.is_estimated : true,
            body.notes || null,
            admin.id,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_REPORT_CREATE',
            entityAffected: 'industrial_monthly_reports',
            newValue: insertRes.rows[0],
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Created industrial report ${body.reporting_month}/${body.reporting_year} for company ${body.company_id}`,
        });
        reply.status(201).send(insertRes.rows[0]);
    });
    // Admin update monthly report
    fastify.put('/industrial/monthly/:reportId', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const { reportId } = request.params;
        const body = request.body;
        const currentRes = await (0, db_1.query)('SELECT * FROM industrial_monthly_reports WHERE id = $1', [reportId]);
        if (currentRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Monthly report not found' });
            return;
        }
        const oldReport = currentRes.rows[0];
        const merged = {
            company_id: body.company_id || oldReport.company_id,
            reporting_month: body.reporting_month || oldReport.reporting_month,
            reporting_year: body.reporting_year || oldReport.reporting_year,
            raw_groundnut_mt: body.raw_groundnut_mt !== undefined ? body.raw_groundnut_mt : Number(oldReport.raw_groundnut_mt),
            source_state_id: body.source_state_id !== undefined ? body.source_state_id : oldReport.source_state_id,
            source_lga_id: body.source_lga_id !== undefined ? body.source_lga_id : oldReport.source_lga_id,
            oil_output_mt: body.oil_output_mt !== undefined ? body.oil_output_mt : Number(oldReport.oil_output_mt),
            byproduct_output_mt: body.byproduct_output_mt !== undefined ? body.byproduct_output_mt : Number(oldReport.byproduct_output_mt),
            avg_seed_cost_per_mt: body.avg_seed_cost_per_mt !== undefined ? body.avg_seed_cost_per_mt : Number(oldReport.avg_seed_cost_per_mt),
            operating_cost: body.operating_cost !== undefined ? body.operating_cost : Number(oldReport.operating_cost),
            selling_price_per_liter: body.selling_price_per_liter !== undefined ? body.selling_price_per_liter : Number(oldReport.selling_price_per_liter),
            data_source: body.data_source || oldReport.data_source,
            is_estimated: body.is_estimated !== undefined ? body.is_estimated : oldReport.is_estimated,
            notes: body.notes !== undefined ? body.notes : oldReport.notes,
        };
        const monthYearError = validateMonthYear(merged.reporting_month, merged.reporting_year);
        if (monthYearError) {
            reply.status(400).send({ error: 'Bad Request', message: monthYearError });
            return;
        }
        const calc = buildCalculatedReportFields(merged);
        const updateRes = await (0, db_1.query)(`UPDATE industrial_monthly_reports
       SET
         company_id = $1,
         reporting_month = $2,
         reporting_year = $3,
         raw_groundnut_mt = $4,
         source_state_id = $5,
         source_lga_id = $6,
         oil_output_mt = $7,
         oil_output_liters = $8,
         oil_output_jerrycans = $9,
         byproduct_output_mt = $10,
         avg_seed_cost_per_mt = $11,
         operating_cost = $12,
         selling_price_per_liter = $13,
         estimated_revenue = $14,
         estimated_profit = $15,
         estimated_profit_margin = $16,
         data_source = $17,
         is_estimated = $18,
         notes = $19,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $20
       RETURNING *`, [
            merged.company_id,
            merged.reporting_month,
            merged.reporting_year,
            merged.raw_groundnut_mt,
            merged.source_state_id || null,
            merged.source_lga_id || null,
            merged.oil_output_mt,
            calc.oil_output_liters,
            calc.oil_output_jerrycans,
            calc.byproduct_output_mt,
            merged.avg_seed_cost_per_mt,
            merged.operating_cost,
            merged.selling_price_per_liter,
            calc.estimated_revenue,
            calc.estimated_profit,
            calc.estimated_profit_margin,
            merged.data_source || 'MANUAL_ADMIN',
            merged.is_estimated !== undefined ? merged.is_estimated : true,
            merged.notes || null,
            reportId,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_REPORT_UPDATE',
            entityAffected: 'industrial_monthly_reports',
            previousValue: oldReport,
            newValue: updateRes.rows[0],
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Updated industrial report ${reportId}`,
        });
        reply.send(updateRes.rows[0]);
    });
    // Admin delete monthly report
    fastify.delete('/industrial/monthly/:reportId', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const { reportId } = request.params;
        const currentRes = await (0, db_1.query)('SELECT * FROM industrial_monthly_reports WHERE id = $1', [reportId]);
        if (currentRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Monthly report not found' });
            return;
        }
        const oldReport = currentRes.rows[0];
        await (0, db_1.query)('DELETE FROM industrial_monthly_reports WHERE id = $1', [reportId]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_REPORT_DELETE',
            entityAffected: 'industrial_monthly_reports',
            previousValue: oldReport,
            newValue: { deleted: true, id: reportId },
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Deleted industrial report ${reportId}`,
        });
        reply.send({ message: 'Monthly report deleted successfully' });
    });
}
