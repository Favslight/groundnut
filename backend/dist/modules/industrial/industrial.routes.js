"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.industrialRoutes = industrialRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
const audit_1 = require("../../utils/audit");
const industrial_utils_1 = require("./industrial.utils");
async function industrialRoutes(fastify) {
    // Public registry list (read only)
    fastify.get('/companies', async (_request, reply) => {
        const res = await (0, db_1.query)(`SELECT
        c.*,
        s.name as state_name,
        l.name as lga_name,
        COALESCE(SUM(r.oil_output_mt), 0)::numeric as total_oil_output_mt,
        COALESCE(SUM(r.oil_output_liters), 0)::numeric as total_oil_output_liters,
        COALESCE(SUM(r.oil_output_jerrycans), 0)::numeric as total_oil_output_jerrycans
      FROM oil_processing_companies c
      LEFT JOIN states s ON c.state_id = s.id
      LEFT JOIN lgas l ON c.lga_id = l.id
      LEFT JOIN industrial_monthly_reports r ON r.company_id = c.id
      WHERE c.is_active = TRUE
      GROUP BY c.id, s.name, l.name
      ORDER BY c.processing_capacity_mt DESC, c.company_name ASC`);
        reply.send(res.rows);
    });
    // Public company details by slug (no internal notes)
    fastify.get('/companies/:slug', async (request, reply) => {
        const { slug } = request.params;
        const companyRes = await (0, db_1.query)(`SELECT c.*, s.name as state_name, l.name as lga_name
       FROM oil_processing_companies c
       LEFT JOIN states s ON c.state_id = s.id
       LEFT JOIN lgas l ON c.lga_id = l.id
       WHERE c.slug = $1 AND c.is_active = TRUE`, [slug]);
        if (companyRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Industrial company not found' });
            return;
        }
        const company = companyRes.rows[0];
        const reportsRes = await (0, db_1.query)(`SELECT
        id, reporting_month, reporting_year, raw_groundnut_mt,
        oil_output_mt, oil_output_liters, oil_output_jerrycans,
        byproduct_output_mt, selling_price_per_liter,
        estimated_revenue, estimated_profit, estimated_profit_margin,
        data_source, is_estimated, created_at, updated_at
       FROM industrial_monthly_reports
       WHERE company_id = $1
       ORDER BY reporting_year DESC, reporting_month DESC
       LIMIT 24`, [company.id]);
        reply.send({
            company,
            reports: reportsRes.rows,
            labels: ['DEMO DATA', 'ESTIMATED', 'INDUSTRY BENCHMARK'],
        });
    });
    // Admin registry list (includes inactive)
    fastify.get('/companies/admin/all', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (_request, reply) => {
        const res = await (0, db_1.query)(`SELECT c.*, s.name as state_name, l.name as lga_name
       FROM oil_processing_companies c
       LEFT JOIN states s ON c.state_id = s.id
       LEFT JOIN lgas l ON c.lga_id = l.id
       ORDER BY c.created_at DESC`);
        reply.send(res.rows);
    });
    // Admin create company
    fastify.post('/companies', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const body = request.body;
        if (!body.company_name || !body.description) {
            reply.status(400).send({ error: 'Bad Request', message: 'company_name and description are required' });
            return;
        }
        const slug = body.slug?.trim() || (0, industrial_utils_1.slugifyCompanyName)(body.company_name);
        const insertRes = await (0, db_1.query)(`INSERT INTO oil_processing_companies (
        company_name, slug, description, state_id, lga_id, address,
        processing_capacity_mt, company_category, contact_email, contact_phone, logo_url,
        established_year, is_active
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $12, $13
      ) RETURNING *`, [
            body.company_name.trim(),
            slug,
            body.description.trim(),
            body.state_id || null,
            body.lga_id || null,
            body.address || null,
            body.processing_capacity_mt || 0,
            body.company_category || 'MID_SCALE',
            body.contact_email || null,
            body.contact_phone || null,
            body.logo_url || null,
            body.established_year || null,
            body.is_active !== undefined ? body.is_active : true,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_COMPANY_CREATE',
            entityAffected: 'oil_processing_companies',
            newValue: insertRes.rows[0],
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Created industrial company "${insertRes.rows[0].company_name}"`,
        });
        reply.status(201).send(insertRes.rows[0]);
    });
    // Admin update company
    fastify.put('/companies/:companyId', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const { companyId } = request.params;
        const body = request.body;
        const currentRes = await (0, db_1.query)('SELECT * FROM oil_processing_companies WHERE id = $1', [companyId]);
        if (currentRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Company not found' });
            return;
        }
        const oldCompany = currentRes.rows[0];
        const nextName = body.company_name?.trim() || oldCompany.company_name;
        const nextSlug = body.slug?.trim() || (body.company_name ? (0, industrial_utils_1.slugifyCompanyName)(body.company_name) : oldCompany.slug);
        const updateRes = await (0, db_1.query)(`UPDATE oil_processing_companies
       SET
         company_name = $1,
         slug = $2,
         description = $3,
         state_id = $4,
         lga_id = $5,
         address = $6,
         processing_capacity_mt = $7,
         company_category = $8,
         contact_email = $9,
         contact_phone = $10,
         logo_url = $11,
         established_year = $12,
         is_active = $13,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $14
       RETURNING *`, [
            nextName,
            nextSlug,
            body.description?.trim() || oldCompany.description,
            body.state_id !== undefined ? body.state_id : oldCompany.state_id,
            body.lga_id !== undefined ? body.lga_id : oldCompany.lga_id,
            body.address !== undefined ? body.address : oldCompany.address,
            body.processing_capacity_mt !== undefined ? body.processing_capacity_mt : oldCompany.processing_capacity_mt,
            body.company_category || oldCompany.company_category,
            body.contact_email !== undefined ? body.contact_email : oldCompany.contact_email,
            body.contact_phone !== undefined ? body.contact_phone : oldCompany.contact_phone,
            body.logo_url !== undefined ? body.logo_url : oldCompany.logo_url,
            body.established_year !== undefined ? body.established_year : oldCompany.established_year,
            body.is_active !== undefined ? body.is_active : oldCompany.is_active,
            companyId,
        ]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_COMPANY_UPDATE',
            entityAffected: 'oil_processing_companies',
            previousValue: oldCompany,
            newValue: updateRes.rows[0],
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Updated industrial company "${updateRes.rows[0].company_name}"`,
        });
        reply.send(updateRes.rows[0]);
    });
    // Admin delete company (soft delete via inactive)
    fastify.delete('/companies/:companyId', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (request, reply) => {
        const admin = request.user;
        const { companyId } = request.params;
        const currentRes = await (0, db_1.query)('SELECT * FROM oil_processing_companies WHERE id = $1', [companyId]);
        if (currentRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Company not found' });
            return;
        }
        const oldCompany = currentRes.rows[0];
        const deactivateRes = await (0, db_1.query)(`UPDATE oil_processing_companies
       SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`, [companyId]);
        await (0, audit_1.logAudit)({
            performedBy: admin.id,
            actionType: 'INDUSTRIAL_COMPANY_DELETE',
            entityAffected: 'oil_processing_companies',
            previousValue: oldCompany,
            newValue: deactivateRes.rows[0],
            ipAddress: request.ip,
        });
        await (0, audit_1.logAdminAction)({
            adminId: admin.id,
            actionDetails: `Soft-deleted industrial company "${oldCompany.company_name}"`,
        });
        reply.send({ message: 'Company deactivated successfully', company: deactivateRes.rows[0] });
    });
}
