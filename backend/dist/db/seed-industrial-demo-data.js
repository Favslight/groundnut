"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const industrial_utils_1 = require("../modules/industrial/industrial.utils");
const companies = [
    {
        company_name: 'Gerawa Oil Mill Nigeria Limited',
        description: 'Large-scale benchmark processor with diversified refinery and national distribution channels.',
        state_code: 'KN',
        processing_capacity_mt: 180000,
        company_category: 'LARGE_SCALE',
        contact_email: 'benchmark.gerawa@demo.ng',
        contact_phone: '08010000011',
        established_year: 2005,
    },
    {
        company_name: 'Tahir Oil Mills Limited',
        description: 'Mid-scale industrial mill with stable benchmark throughput and northern procurement footprint.',
        state_code: 'KN',
        processing_capacity_mt: 18000,
        company_category: 'MID_SCALE',
        contact_email: 'benchmark.tahir@demo.ng',
        contact_phone: '08010000012',
        established_year: 2011,
    },
    {
        company_name: 'Yakasai Oilmills Limited',
        description: 'Mid-scale refinery benchmarked for consistent output and strong local market offtake.',
        state_code: 'KN',
        processing_capacity_mt: 18000,
        company_category: 'MID_SCALE',
        contact_email: 'benchmark.yakasai@demo.ng',
        contact_phone: '08010000013',
        established_year: 2010,
    },
    {
        company_name: 'ASEEDCO Oil Mill LTD',
        description: 'Structured benchmark operator focused on contract processing and packaged edible oil.',
        state_code: 'KD',
        processing_capacity_mt: 3600,
        company_category: 'SMALL_SCALE',
        contact_email: 'benchmark.aseedco@demo.ng',
        contact_phone: '08010000014',
        established_year: 2014,
    },
    {
        company_name: 'Sunola Foods Limited',
        description: 'Food processing company benchmarked for value-added groundnut oil production lines.',
        state_code: 'KD',
        processing_capacity_mt: 3600,
        company_category: 'SMALL_SCALE',
        contact_email: 'benchmark.sunola@demo.ng',
        contact_phone: '08010000015',
        established_year: 2016,
    },
    {
        company_name: 'Mamia Seeds Oil Limited',
        description: 'Regional processor benchmarked for efficient seed conversion and urban retail penetration.',
        state_code: 'KT',
        processing_capacity_mt: 14400,
        company_category: 'MID_SCALE',
        contact_email: 'benchmark.mamia@demo.ng',
        contact_phone: '08010000016',
        established_year: 2013,
    },
    {
        company_name: 'Deenkings Oil',
        description: 'Compact benchmark processing cluster with low-volume monthly throughput and local supply links.',
        state_code: 'KD',
        processing_capacity_mt: 1800,
        company_category: 'COTTAGE_CLUSTER',
        contact_email: 'benchmark.deenkings@demo.ng',
        contact_phone: '08010000017',
        established_year: 2019,
    },
    {
        company_name: 'BUA Foods',
        description: 'Large integrated food company benchmarked for industrial-scale extraction and packaging output.',
        state_code: 'KN',
        processing_capacity_mt: 48000,
        company_category: 'LARGE_SCALE',
        contact_email: 'benchmark.bua@demo.ng',
        contact_phone: '08010000018',
        established_year: 2008,
    },
];
const monthlyBenchmarks = [
    {
        company_name: 'Gerawa Oil Mill Nigeria Limited',
        raw_groundnut_mt: 15000,
        oil_output_mt: 15000,
        byproduct_output_mt: 1200,
        avg_seed_cost_per_mt: 590000,
        operating_cost: 850000000,
        selling_price_per_liter: 1650,
    },
    {
        company_name: 'BUA Foods',
        raw_groundnut_mt: 4000,
        oil_output_mt: 4000,
        byproduct_output_mt: 320,
        avg_seed_cost_per_mt: 605000,
        operating_cost: 250000000,
        selling_price_per_liter: 1700,
    },
    {
        company_name: 'Tahir Oil Mills Limited',
        raw_groundnut_mt: 1200,
        oil_output_mt: 1200,
        byproduct_output_mt: 96,
        avg_seed_cost_per_mt: 575000,
        operating_cost: 92000000,
        selling_price_per_liter: 1600,
    },
    {
        company_name: 'Yakasai Oilmills Limited',
        raw_groundnut_mt: 1200,
        oil_output_mt: 1200,
        byproduct_output_mt: 96,
        avg_seed_cost_per_mt: 568000,
        operating_cost: 90000000,
        selling_price_per_liter: 1580,
    },
    {
        company_name: 'ASEEDCO Oil Mill LTD',
        raw_groundnut_mt: 250,
        oil_output_mt: 250,
        byproduct_output_mt: 20,
        avg_seed_cost_per_mt: 560000,
        operating_cost: 28000000,
        selling_price_per_liter: 1550,
    },
    {
        company_name: 'Sunola Foods Limited',
        raw_groundnut_mt: 250,
        oil_output_mt: 250,
        byproduct_output_mt: 20,
        avg_seed_cost_per_mt: 558000,
        operating_cost: 27500000,
        selling_price_per_liter: 1540,
    },
    {
        company_name: 'Mamia Seeds Oil Limited',
        raw_groundnut_mt: 900,
        oil_output_mt: 900,
        byproduct_output_mt: 72,
        avg_seed_cost_per_mt: 572000,
        operating_cost: 68000000,
        selling_price_per_liter: 1590,
    },
    {
        company_name: 'Deenkings Oil',
        raw_groundnut_mt: 15,
        oil_output_mt: 15,
        byproduct_output_mt: 1.2,
        avg_seed_cost_per_mt: 550000,
        operating_cost: 2500000,
        selling_price_per_liter: 1500,
    },
];
function monthFactor(month) {
    const factors = [0.95, 1.03, 1.08, 0.98, 1.05, 1.12];
    return factors[(month - 1) % factors.length];
}
async function seedIndustrialDemoData() {
    const client = await index_1.pool.connect();
    try {
        await client.query('BEGIN');
        const adminRes = await client.query(`SELECT id FROM users WHERE role IN ('OVERSEER', 'SUPER_ADMIN', 'ADMIN') ORDER BY role DESC LIMIT 1`);
        if (adminRes.rowCount === 0) {
            throw new Error('No admin user found. Run db init to seed administrative users before seeding industrial demo data.');
        }
        const createdBy = adminRes.rows[0].id;
        const stateRows = await client.query('SELECT id, code FROM states');
        const stateByCode = new Map(stateRows.rows.map((row) => [row.code, row.id]));
        const lgaRows = await client.query(`SELECT DISTINCT ON (state_id) state_id, id FROM lgas ORDER BY state_id, id`);
        const primaryLgaByState = new Map(lgaRows.rows.map((row) => [row.state_id, row.id]));
        const companyIdByName = new Map();
        for (const company of companies) {
            const stateId = stateByCode.get(company.state_code) || null;
            const lgaId = stateId ? (primaryLgaByState.get(stateId) || null) : null;
            const slug = (0, industrial_utils_1.slugifyCompanyName)(company.company_name);
            const companyRes = await client.query(`INSERT INTO oil_processing_companies (
          company_name, slug, description, state_id, lga_id, address,
          processing_capacity_mt, company_category, contact_email, contact_phone,
          established_year, is_active
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10,
          $11, TRUE
        )
        ON CONFLICT (slug)
        DO UPDATE SET
          company_name = EXCLUDED.company_name,
          description = EXCLUDED.description,
          state_id = EXCLUDED.state_id,
          lga_id = EXCLUDED.lga_id,
          address = EXCLUDED.address,
          processing_capacity_mt = EXCLUDED.processing_capacity_mt,
          company_category = EXCLUDED.company_category,
          contact_email = EXCLUDED.contact_email,
          contact_phone = EXCLUDED.contact_phone,
          established_year = EXCLUDED.established_year,
          is_active = TRUE,
          updated_at = CURRENT_TIMESTAMP
        RETURNING id`, [
                company.company_name,
                slug,
                company.description,
                stateId,
                lgaId,
                `${company.company_name} Industrial Corridor, ${company.state_code}, Nigeria`,
                company.processing_capacity_mt,
                company.company_category,
                company.contact_email,
                company.contact_phone,
                company.established_year,
            ]);
            companyIdByName.set(company.company_name, companyRes.rows[0].id);
        }
        for (let month = 1; month <= 6; month++) {
            for (const benchmark of monthlyBenchmarks) {
                const companyId = companyIdByName.get(benchmark.company_name);
                if (!companyId)
                    continue;
                const factor = monthFactor(month);
                const rawMt = Number((benchmark.raw_groundnut_mt * factor).toFixed(2));
                const oilMt = Number((benchmark.oil_output_mt * factor).toFixed(2));
                const byproductMt = Number((benchmark.byproduct_output_mt * factor).toFixed(2));
                const avgSeedCost = Number((benchmark.avg_seed_cost_per_mt * (0.97 + month * 0.01)).toFixed(2));
                const operatingCost = Number((benchmark.operating_cost * (0.96 + month * 0.015)).toFixed(2));
                const sellingPrice = Number((benchmark.selling_price_per_liter * (0.98 + month * 0.008)).toFixed(2));
                const profitability = (0, industrial_utils_1.calculateIndustrialProfitability)({
                    rawGroundnutMt: rawMt,
                    oilOutputMt: oilMt,
                    byproductOutputMt: byproductMt,
                    avgSeedCostPerMt: avgSeedCost,
                    operatingCost,
                    sellingPricePerLiter: sellingPrice,
                });
                await client.query(`INSERT INTO industrial_monthly_reports (
            company_id, reporting_month, reporting_year, raw_groundnut_mt,
            source_state_id, source_lga_id,
            oil_output_mt, oil_output_liters, oil_output_jerrycans,
            byproduct_output_mt, avg_seed_cost_per_mt, operating_cost, selling_price_per_liter,
            estimated_revenue, estimated_profit, estimated_profit_margin,
            data_source, is_estimated, notes, created_by
          ) VALUES (
            $1, $2, 2026, $3,
            c.state_id, c.lga_id,
            $4, $5, $6,
            $7, $8, $9, $10,
            $11, $12, $13,
            'DEMO', TRUE, $14, $15
          )
          FROM oil_processing_companies c
          WHERE c.id = $1
          ON CONFLICT (company_id, reporting_month, reporting_year)
          DO UPDATE SET
            raw_groundnut_mt = EXCLUDED.raw_groundnut_mt,
            source_state_id = EXCLUDED.source_state_id,
            source_lga_id = EXCLUDED.source_lga_id,
            oil_output_mt = EXCLUDED.oil_output_mt,
            oil_output_liters = EXCLUDED.oil_output_liters,
            oil_output_jerrycans = EXCLUDED.oil_output_jerrycans,
            byproduct_output_mt = EXCLUDED.byproduct_output_mt,
            avg_seed_cost_per_mt = EXCLUDED.avg_seed_cost_per_mt,
            operating_cost = EXCLUDED.operating_cost,
            selling_price_per_liter = EXCLUDED.selling_price_per_liter,
            estimated_revenue = EXCLUDED.estimated_revenue,
            estimated_profit = EXCLUDED.estimated_profit,
            estimated_profit_margin = EXCLUDED.estimated_profit_margin,
            data_source = 'DEMO',
            is_estimated = TRUE,
            notes = EXCLUDED.notes,
            updated_at = CURRENT_TIMESTAMP`, [
                    companyId,
                    month,
                    rawMt,
                    oilMt,
                    profitability.oilOutputLiters,
                    profitability.oilOutputJerrycans,
                    byproductMt,
                    avgSeedCost,
                    operatingCost,
                    sellingPrice,
                    profitability.estimatedRevenue,
                    profitability.estimatedProfit,
                    profitability.estimatedProfitMargin,
                    `DEMO DATA · INDUSTRY BENCHMARK · ESTIMATED: synthetic monthly benchmark profile for ${benchmark.company_name}.`,
                    createdBy,
                ]);
            }
        }
        await client.query('COMMIT');
        console.log('Industrial demo seed complete: companies + benchmark monthly reports inserted/updated.');
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('Industrial demo seed failed:', err);
        process.exitCode = 1;
    }
    finally {
        client.release();
        await index_1.pool.end();
    }
}
seedIndustrialDemoData();
