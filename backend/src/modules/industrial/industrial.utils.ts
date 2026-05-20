export const MT_TO_LITERS = 1100;
export const MT_TO_JERRYCANS_25L = 44;
export const DEFAULT_BYPRODUCT_VALUE_PER_MT = 45000;

export interface ProfitabilityInputs {
  rawGroundnutMt: number;
  oilOutputMt: number;
  byproductOutputMt: number;
  avgSeedCostPerMt: number;
  operatingCost: number;
  sellingPricePerLiter: number;
  byproductValuePerMt?: number;
}

export interface ProfitabilityOutput {
  oilOutputLiters: number;
  oilOutputJerrycans: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  estimatedProfitMargin: number;
  processingEfficiency: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function convertMtToLiters(mt: number): number {
  return round2(mt * MT_TO_LITERS);
}

export function convertMtToJerryCans(mt: number): number {
  return round2(mt * MT_TO_JERRYCANS_25L);
}

export function calculateIndustrialProfitability(input: ProfitabilityInputs): ProfitabilityOutput {
  const byproductValuePerMt = input.byproductValuePerMt ?? DEFAULT_BYPRODUCT_VALUE_PER_MT;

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

export function slugifyCompanyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
