"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyticsRoutes = analyticsRoutes;
const db_1 = require("../../db");
const rbac_1 = require("../../middleware/rbac");
function safeNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
}
async function analyticsRoutes(fastify) {
    // Public national metrics
    fastify.get('/industry/public/summary', async (_request, reply) => {
        const totalsRes = await (0, db_1.query)(`SELECT
         COALESCE(SUM(oil_output_mt), 0)::numeric as total_oil_processed_mt,
         COALESCE(SUM(oil_output_liters), 0)::numeric as total_liters_produced,
         COALESCE(SUM(oil_output_jerrycans), 0)::numeric as total_jerrycans_equivalent,
         COALESCE(SUM(estimated_revenue), 0)::numeric as total_estimated_revenue,
         COALESCE(SUM(estimated_profit), 0)::numeric as total_estimated_profit
       FROM industrial_monthly_reports`);
        const totals = totalsRes.rows[0];
        const estimatedNationalMargin = safeNumber(totals.total_estimated_revenue) > 0
            ? (safeNumber(totals.total_estimated_profit) / safeNumber(totals.total_estimated_revenue)) * 100
            : 0;
        const topStatesRes = await (0, db_1.query)(`SELECT
         COALESCE(ss.name, cs.name, 'Unspecified Source') as state_name,
         COALESCE(SUM(r.oil_output_mt), 0)::numeric as oil_output_mt
       FROM industrial_monthly_reports r
       JOIN oil_processing_companies c ON c.id = r.company_id
       LEFT JOIN states ss ON ss.id = r.source_state_id
       LEFT JOIN states cs ON cs.id = c.state_id
       GROUP BY COALESCE(ss.name, cs.name, 'Unspecified Source')
       ORDER BY oil_output_mt DESC
       LIMIT 6`);
        const growthRes = await (0, db_1.query)(`WITH monthly AS (
         SELECT reporting_year, reporting_month, SUM(oil_output_mt)::numeric as total_mt
         FROM industrial_monthly_reports
         GROUP BY reporting_year, reporting_month
       ),
       ordered AS (
         SELECT *,
           ROW_NUMBER() OVER (ORDER BY reporting_year DESC, reporting_month DESC) as rn
         FROM monthly
       )
       SELECT
         COALESCE((SELECT total_mt FROM ordered WHERE rn = 1), 0) as current_mt,
         COALESCE((SELECT total_mt FROM ordered WHERE rn = 2), 0) as previous_mt`);
        const currentMt = safeNumber(growthRes.rows[0]?.current_mt);
        const previousMt = safeNumber(growthRes.rows[0]?.previous_mt);
        const processingGrowthPct = previousMt > 0 ? ((currentMt - previousMt) / previousMt) * 100 : 0;
        reply.send({
            totals: {
                total_oil_processed_mt: safeNumber(totals.total_oil_processed_mt),
                total_liters_produced: safeNumber(totals.total_liters_produced),
                total_jerrycans_equivalent: safeNumber(totals.total_jerrycans_equivalent),
                estimated_national_margin: Number(estimatedNationalMargin.toFixed(2)),
            },
            processing_growth_pct: Number(processingGrowthPct.toFixed(2)),
            top_producing_states: topStatesRes.rows,
            labels: ['DEMO DATA', 'ESTIMATED', 'INDUSTRY BENCHMARK'],
        });
    });
    // Public production trends
    fastify.get('/industry/public/trends', async (request, reply) => {
        const q = request.query;
        const hasYear = !!q.reporting_year;
        const values = [];
        let whereClause = '';
        if (hasYear) {
            values.push(Number(q.reporting_year));
            whereClause = 'WHERE reporting_year = $1';
        }
        const res = await (0, db_1.query)(`SELECT
         reporting_year,
         reporting_month,
         SUM(oil_output_mt)::numeric as oil_output_mt,
         SUM(oil_output_liters)::numeric as oil_output_liters,
         SUM(oil_output_jerrycans)::numeric as oil_output_jerrycans,
         SUM(estimated_revenue)::numeric as estimated_revenue,
         SUM(estimated_profit)::numeric as estimated_profit
       FROM industrial_monthly_reports
       ${whereClause}
       GROUP BY reporting_year, reporting_month
       ORDER BY reporting_year ASC, reporting_month ASC`, values);
        reply.send({
            trend_points: res.rows,
            label: 'Projected industrial trend (benchmark data)',
        });
    });
    // Public rankings
    fastify.get('/industry/public/rankings', async (_request, reply) => {
        const outputRes = await (0, db_1.query)(`SELECT
         c.id, c.company_name, c.slug,
         SUM(r.oil_output_mt)::numeric as total_oil_output_mt,
         SUM(r.oil_output_liters)::numeric as total_oil_output_liters,
         SUM(r.oil_output_jerrycans)::numeric as total_oil_output_jerrycans
       FROM oil_processing_companies c
       JOIN industrial_monthly_reports r ON r.company_id = c.id
       WHERE c.is_active = TRUE
       GROUP BY c.id, c.company_name, c.slug
       ORDER BY total_oil_output_mt DESC
       LIMIT 10`);
        const marginRes = await (0, db_1.query)(`SELECT
         c.id, c.company_name, c.slug,
         AVG(r.estimated_profit_margin)::numeric as avg_estimated_profit_margin
       FROM oil_processing_companies c
       JOIN industrial_monthly_reports r ON r.company_id = c.id
       WHERE c.is_active = TRUE
       GROUP BY c.id, c.company_name, c.slug
       ORDER BY avg_estimated_profit_margin DESC
       LIMIT 10`);
        const efficiencyRes = await (0, db_1.query)(`SELECT
         c.id, c.company_name, c.slug,
         AVG(CASE WHEN r.raw_groundnut_mt > 0 THEN (r.oil_output_mt / r.raw_groundnut_mt) * 100 ELSE 0 END)::numeric as avg_processing_efficiency_pct
       FROM oil_processing_companies c
       JOIN industrial_monthly_reports r ON r.company_id = c.id
       WHERE c.is_active = TRUE
       GROUP BY c.id, c.company_name, c.slug
       ORDER BY avg_processing_efficiency_pct DESC
       LIMIT 10`);
        reply.send({
            top_processors_by_output: outputRes.rows,
            highest_estimated_margin: marginRes.rows,
            most_efficient_processors: efficiencyRes.rows,
            label: 'All metrics are estimated benchmark analytics',
        });
    });
    // Public company analytics by slug
    fastify.get('/industry/public/companies/:slug', async (request, reply) => {
        const { slug } = request.params;
        const companyRes = await (0, db_1.query)(`SELECT c.*, s.name as state_name, l.name as lga_name
       FROM oil_processing_companies c
       LEFT JOIN states s ON s.id = c.state_id
       LEFT JOIN lgas l ON l.id = c.lga_id
       WHERE c.slug = $1 AND c.is_active = TRUE`, [slug]);
        if (companyRes.rowCount === 0) {
            reply.status(404).send({ error: 'Not Found', message: 'Company not found' });
            return;
        }
        const company = companyRes.rows[0];
        const trendRes = await (0, db_1.query)(`SELECT
         reporting_year,
         reporting_month,
         raw_groundnut_mt,
         oil_output_mt,
         oil_output_liters,
         oil_output_jerrycans,
         estimated_revenue,
         estimated_profit,
         estimated_profit_margin,
         CASE WHEN raw_groundnut_mt > 0 THEN (oil_output_mt / raw_groundnut_mt) * 100 ELSE 0 END as processing_efficiency_pct
       FROM industrial_monthly_reports
       WHERE company_id = $1
       ORDER BY reporting_year ASC, reporting_month ASC`, [company.id]);
        const sourceRegionsRes = await (0, db_1.query)(`SELECT
         COALESCE(s.name, 'Unspecified') as source_state_name,
         COALESCE(l.name, 'Unspecified') as source_lga_name,
         SUM(raw_groundnut_mt)::numeric as sourced_mt
       FROM industrial_monthly_reports r
       LEFT JOIN states s ON s.id = r.source_state_id
       LEFT JOIN lgas l ON l.id = r.source_lga_id
       WHERE r.company_id = $1
       GROUP BY COALESCE(s.name, 'Unspecified'), COALESCE(l.name, 'Unspecified')
       ORDER BY sourced_mt DESC
       LIMIT 12`, [company.id]);
        reply.send({
            company,
            trend_points: trendRes.rows,
            source_regions: sourceRegionsRes.rows,
            labels: ['DEMO DATA', 'ESTIMATED', 'INDUSTRY BENCHMARK'],
        });
    });
    // Admin analytics (includes richer operational fields)
    fastify.get('/industry/admin/summary', { preHandler: [rbac_1.authenticate, (0, rbac_1.requireMinRole)('ADMIN')] }, async (_request, reply) => {
        const res = await (0, db_1.query)(`SELECT
         COUNT(DISTINCT c.id)::int as total_companies,
         COUNT(DISTINCT CASE WHEN c.is_active = TRUE THEN c.id END)::int as active_companies,
         COUNT(r.id)::int as total_reports,
         COALESCE(SUM(r.raw_groundnut_mt), 0)::numeric as total_raw_groundnut_mt,
         COALESCE(SUM(r.oil_output_mt), 0)::numeric as total_oil_output_mt,
         COALESCE(SUM(r.oil_output_liters), 0)::numeric as total_oil_output_liters,
         COALESCE(SUM(r.estimated_revenue), 0)::numeric as total_estimated_revenue,
         COALESCE(SUM(r.estimated_profit), 0)::numeric as total_estimated_profit
       FROM oil_processing_companies c
       LEFT JOIN industrial_monthly_reports r ON r.company_id = c.id`);
        reply.send({
            ...res.rows[0],
            labels: ['DEMO DATA', 'ESTIMATED', 'INDUSTRY BENCHMARK'],
        });
    });
}
