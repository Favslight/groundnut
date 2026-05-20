"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_BYPRODUCT_VALUE_PER_MT = exports.MT_TO_JERRYCANS_25L = exports.MT_TO_LITERS = void 0;
exports.round2 = round2;
exports.convertMtToLiters = convertMtToLiters;
exports.convertMtToJerryCans = convertMtToJerryCans;
exports.calculateIndustrialProfitability = calculateIndustrialProfitability;
exports.slugifyCompanyName = slugifyCompanyName;
exports.MT_TO_LITERS = 1100;
exports.MT_TO_JERRYCANS_25L = 44;
exports.DEFAULT_BYPRODUCT_VALUE_PER_MT = 45000;
function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
function convertMtToLiters(mt) {
    return round2(mt * exports.MT_TO_LITERS);
}
function convertMtToJerryCans(mt) {
    return round2(mt * exports.MT_TO_JERRYCANS_25L);
}
function calculateIndustrialProfitability(input) {
    const byproductValuePerMt = input.byproductValuePerMt ?? exports.DEFAULT_BYPRODUCT_VALUE_PER_MT;
    const oilOutputLiters = convertMtToLiters(input.oilOutputMt);
    const oilOutputJerrycans = convertMtToJerryCans(input.oilOutputMt);
    const oilRevenue = oilOutputLiters * input.sellingPricePerLiter;
    const byproductRevenue = input.byproductOutputMt * byproductValuePerMt;
    const estimatedRevenue = oilRevenue + byproductRevenue;
    const rawMaterialCost = input.rawGroundnutMt * input.avgSeedCostPerMt;
    const totalCost = rawMaterialCost + input.operatingCost;
    const estimatedProfit = estimatedRevenue - totalCost;
    const estimatedProfitMargin = estimatedRevenue > 0 ? (estimatedProfit / estimatedRevenue) * 100 : 0;
    const processingEfficiency = input.rawGroundnutMt > 0
        ? (input.oilOutputMt / input.rawGroundnutMt) * 100
        : 0;
    return {
        oilOutputLiters: round2(oilOutputLiters),
        oilOutputJerrycans: round2(oilOutputJerrycans),
        estimatedRevenue: round2(estimatedRevenue),
        estimatedProfit: round2(estimatedProfit),
        estimatedProfitMargin: round2(estimatedProfitMargin),
        processingEfficiency: round2(processingEfficiency),
    };
}
function slugifyCompanyName(name) {
    return name
        .trim()
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
